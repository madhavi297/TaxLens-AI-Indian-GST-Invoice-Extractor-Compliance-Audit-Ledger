import type {
  AuditCheck,
  ExtractedInvoice,
  InvoiceRecord,
} from "@/types/invoice";
import { resolveStateFromGstin } from "./stateCodes.ts";

// Official 15-character Indian GSTIN regex:
// 2 digits state code + 5 uppercase PAN letters + 4 digits + 1 letter + 1 entity char + 'Z' + 1 checksum char
export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export interface AuditResult {
  vendorStateCode: string;
  vendorStateName: string;
  buyerStateCode: string;
  buyerStateName: string;
  supplyType: "INTRA_STATE" | "INTER_STATE" | "UNKNOWN";
  status: "VERIFIED" | "NEEDS_REVIEW";
  route: "LEDGER" | "EXCEPTIONS";
  checks: AuditCheck[];
  issues: string[];
}

/**
 * Deterministic GST compliance & arithmetic audit engine.
 * Philosophy: AI extracts fields from unstructured documents; deterministic code verifies every rule.
 */
export function auditGstInvoice(
  raw: ExtractedInvoice,
  existingRecords: Pick<InvoiceRecord, "extracted">[] = []
): AuditResult {
  const vendorGstin = (raw.vendorGstin || "").trim().toUpperCase();
  const buyerGstin = (raw.buyerGstin || "").trim().toUpperCase();
  const invoiceNumber = (raw.invoiceNumber || "").trim();
  const invoiceDate = (raw.invoiceDate || "").trim();

  const taxable = round2(raw.taxableValue);
  const cgst = round2(raw.cgst);
  const sgst = round2(raw.sgst);
  const igst = round2(raw.igst);
  const total = round2(raw.totalAmount);

  const vendorState = resolveStateFromGstin(vendorGstin);
  const buyerState = resolveStateFromGstin(buyerGstin);

  const checks: AuditCheck[] = [];

  // 1. Seller GSTIN structure
  const vendorGstinValid = GSTIN_REGEX.test(vendorGstin);
  checks.push({
    id: "seller-gstin",
    rule: "Seller GSTIN Format (15-char)",
    passed: vendorGstinValid,
    severity: vendorGstinValid ? "info" : "error",
    detail: vendorGstinValid
      ? `Valid GSTIN ${vendorGstin} (${vendorState.name})`
      : `Seller GSTIN "${vendorGstin || "EMPTY"}" is missing or malformed`,
  });

  // 2. Buyer GSTIN structure (when provided)
  const buyerPresent = buyerGstin.length > 0;
  const buyerGstinValid = !buyerPresent || GSTIN_REGEX.test(buyerGstin);
  if (buyerPresent) {
    checks.push({
      id: "buyer-gstin",
      rule: "Buyer GSTIN Format (15-char)",
      passed: buyerGstinValid,
      severity: buyerGstinValid ? "info" : "error",
      detail: buyerGstinValid
        ? `Valid Buyer GSTIN ${buyerGstin} (${buyerState.name})`
        : `Buyer GSTIN "${buyerGstin}" is malformed`,
    });
  }

  // 3. Invoice number & date
  const hasInvoiceNo = invoiceNumber.length > 0;
  checks.push({
    id: "invoice-number",
    rule: "Invoice Number Presence",
    passed: hasInvoiceNo,
    severity: hasInvoiceNo ? "info" : "error",
    detail: hasInvoiceNo
      ? `Invoice #${invoiceNumber}`
      : "Invoice number missing",
  });

  const validDate =
    ISO_DATE_REGEX.test(invoiceDate) && !Number.isNaN(Date.parse(invoiceDate));
  checks.push({
    id: "invoice-date",
    rule: "Invoice Date Validity (YYYY-MM-DD)",
    passed: validDate,
    severity: validDate ? "info" : "error",
    detail: validDate
      ? `Valid date ${invoiceDate}`
      : `Invoice date "${invoiceDate || "EMPTY"}" is missing or unreadable`,
  });

  // 4. Tax head mutual exclusion (IGST vs CGST+SGST)
  const mixedTaxHeads = igst > 0 && (cgst > 0 || sgst > 0);
  checks.push({
    id: "tax-head-exclusion",
    rule: "GST Tax Head Exclusivity",
    passed: !mixedTaxHeads,
    severity: mixedTaxHeads ? "error" : "info",
    detail: mixedTaxHeads
      ? `Both IGST (₹${igst}) and CGST/SGST (₹${cgst}/₹${sgst}) charged on the same invoice`
      : igst > 0
        ? "Inter-state IGST tax structure applied"
        : "Intra-state CGST + SGST tax structure applied",
  });

  // 5. CGST == SGST symmetry
  const cgstSgstBalanced = Math.abs(cgst - sgst) <= 1;
  checks.push({
    id: "cgst-sgst-symmetry",
    rule: "CGST / SGST Symmetry",
    passed: cgstSgstBalanced,
    severity: cgstSgstBalanced ? "info" : "error",
    detail: cgstSgstBalanced
      ? `CGST (₹${cgst}) matches SGST (₹${sgst})`
      : `CGST (₹${cgst}) and SGST (₹${sgst}) do not match`,
  });

  // 6. State-code consistency when both GSTINs are valid
  let supplyType: AuditResult["supplyType"] = "UNKNOWN";
  if (vendorState.code && buyerState.code) {
    supplyType =
      vendorState.code === buyerState.code ? "INTRA_STATE" : "INTER_STATE";
  } else if (igst > 0 && cgst === 0 && sgst === 0) {
    supplyType = "INTER_STATE";
  } else if ((cgst > 0 || sgst > 0) && igst === 0) {
    supplyType = "INTRA_STATE";
  }

  if (vendorGstinValid && buyerPresent && buyerGstinValid) {
    const sameState = vendorState.code === buyerState.code;
    const stateRulePassed = sameState
      ? igst === 0 && (cgst > 0 || sgst > 0 || taxable === 0)
      : igst > 0 && cgst === 0 && sgst === 0;

    checks.push({
      id: "supply-type-consistency",
      rule: "Place of Supply vs. Tax Type",
      passed: stateRulePassed,
      severity: stateRulePassed ? "info" : "error",
      detail: stateRulePassed
        ? sameState
          ? `Intra-state (${vendorState.name} -> ${buyerState.name}) correctly billed with CGST + SGST`
          : `Inter-state (${vendorState.name} -> ${buyerState.name}) correctly billed with IGST`
        : sameState
          ? `Same-state transaction (${vendorState.name}) incorrectly billed with IGST instead of CGST + SGST`
          : `Cross-state transaction (${vendorState.name} -> ${buyerState.name}) must charge IGST, not CGST/SGST`,
    });
  }

  // 7. Grand total arithmetic check (allow ₹2 rounding tolerance)
  const expectedTotal = round2(taxable + cgst + sgst + igst);
  const diff = Math.abs(expectedTotal - total);
  const mathPassed = total > 0 && diff <= 2;
  checks.push({
    id: "grand-total-math",
    rule: "Taxable + GST = Grand Total",
    passed: mathPassed,
    severity: mathPassed ? "info" : "error",
    detail: mathPassed
      ? `₹${taxable} + ₹${round2(cgst + sgst + igst)} tax = ₹${total} (verified)`
      : `Grand total ₹${total} does not equal taxable + tax (₹${expectedTotal.toFixed(2)}, diff ₹${diff.toFixed(2)})`,
  });

  // 8. Duplicate invoice check
  const isDuplicate =
    hasInvoiceNo &&
    vendorGstin.length > 0 &&
    existingRecords.some(
      (rec) =>
        rec.extracted.invoiceNumber.trim().toLowerCase() ===
          invoiceNumber.toLowerCase() &&
        rec.extracted.vendorGstin.trim().toUpperCase() === vendorGstin
    );

  checks.push({
    id: "duplicate-check",
    rule: "Duplicate Invoice Guard",
    passed: !isDuplicate,
    severity: isDuplicate ? "error" : "info",
    detail: isDuplicate
      ? `Duplicate invoice #${invoiceNumber} already exists for GSTIN ${vendorGstin}`
      : "No duplicate invoice detected in ledger",
  });

  const issues = checks.filter((c) => !c.passed).map((c) => c.detail);
  const passedAll = issues.length === 0;

  return {
    vendorStateCode: vendorState.code,
    vendorStateName: vendorState.name,
    buyerStateCode: buyerState.code,
    buyerStateName: buyerState.name,
    supplyType,
    status: passedAll ? "VERIFIED" : "NEEDS_REVIEW",
    route: passedAll ? "LEDGER" : "EXCEPTIONS",
    checks,
    issues,
  };
}
