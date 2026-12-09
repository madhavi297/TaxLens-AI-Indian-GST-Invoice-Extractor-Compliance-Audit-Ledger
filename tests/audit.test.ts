import test from "node:test";
import assert from "node:assert/strict";
import { auditGstInvoice } from "../src/lib/gst/auditor.ts";
import { parseInvoiceDeterministic } from "../src/lib/gst/fallbackParser.ts";
import { DEMO_INVOICE_PRESETS } from "../src/data/demoInvoices.ts";

test("approves valid intra-state invoice with CGST + SGST", () => {
  const parsed = parseInvoiceDeterministic(DEMO_INVOICE_PRESETS[0].rawText);
  const audit = auditGstInvoice(parsed, []);

  assert.equal(audit.status, "VERIFIED");
  assert.equal(audit.route, "LEDGER");
  assert.equal(audit.supplyType, "INTRA_STATE");
  assert.equal(audit.vendorStateCode, "27");
  assert.equal(audit.vendorStateName, "Maharashtra");
  assert.equal(audit.issues.length, 0);
});

test("approves valid inter-state invoice with IGST", () => {
  const parsed = parseInvoiceDeterministic(DEMO_INVOICE_PRESETS[1].rawText);
  const audit = auditGstInvoice(parsed, []);

  assert.equal(audit.status, "VERIFIED");
  assert.equal(audit.route, "LEDGER");
  assert.equal(audit.supplyType, "INTER_STATE");
  assert.equal(audit.vendorStateCode, "29");
  assert.equal(audit.buyerStateCode, "27");
  assert.equal(audit.issues.length, 0);
});

test("flags faulty demo invoice with multiple compliance errors", () => {
  const parsed = parseInvoiceDeterministic(DEMO_INVOICE_PRESETS[2].rawText);
  const audit = auditGstInvoice(parsed, []);

  assert.equal(audit.status, "NEEDS_REVIEW");
  assert.equal(audit.route, "EXCEPTIONS");
  assert.ok(audit.issues.length >= 3);
  assert.ok(audit.issues.some((i) => /GSTIN/i.test(i)));
  assert.ok(audit.issues.some((i) => /IGST.*CGST/i.test(i)));
  assert.ok(audit.issues.some((i) => /does not equal/i.test(i)));
});

test("flags cross-state transaction incorrectly billed with CGST + SGST", () => {
  const audit = auditGstInvoice(
    {
      vendorName: "Delhi Logistics",
      vendorGstin: "07AAACM9182R1Z1",
      buyerName: "Mumbai Retail",
      buyerGstin: "27AADCK8821M1Z2",
      invoiceNumber: "DL-101",
      invoiceDate: "2026-11-20",
      taxableValue: 10000,
      cgst: 900,
      sgst: 900,
      igst: 0,
      totalAmount: 11800,
      currency: "INR",
      lineItemsSummary: "Freight",
    },
    []
  );

  assert.equal(audit.status, "NEEDS_REVIEW");
  assert.ok(audit.issues.some((i) => /Cross-state transaction/i.test(i)));
});

test("flags duplicate invoice number for the same seller GSTIN", () => {
  const parsed = parseInvoiceDeterministic(DEMO_INVOICE_PRESETS[0].rawText);
  const audit = auditGstInvoice(parsed, [{ extracted: parsed }]);

  assert.equal(audit.status, "NEEDS_REVIEW");
  assert.equal(audit.route, "EXCEPTIONS");
  assert.ok(audit.issues.some((i) => /Duplicate invoice/i.test(i)));
});
