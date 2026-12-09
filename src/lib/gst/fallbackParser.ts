import type { ExtractedInvoice } from "@/types/invoice";
import { GSTIN_REGEX } from "./auditor.ts";

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[₹,\s]|INR|Rs\.?/gi, "").trim();
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : 0;
}

function normalizeDate(raw: string): string {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }

  // DD MMM YYYY e.g. 14 Nov 2026
  const dMonY = s.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dMonY) {
    const mon = MONTH_MAP[dMonY[2].toLowerCase()];
    if (mon) {
      return `${dMonY[3]}-${mon}-${dMonY[1].padStart(2, "0")}`;
    }
  }

  return "";
}

function matchFirstAmount(text: string, patterns: RegExp[]): number {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = parseAmount(m[1]);
      if (val >= 0) return val;
    }
  }
  return 0;
}

/**
 * Deterministic regex/heuristic parser for Indian GST tax invoices.
 * Used automatically when no Gemini API key is configured or as an offline fallback.
 */
export function parseInvoiceDeterministic(rawText: string): ExtractedInvoice {
  const text = (rawText || "").replace(/\r\n/g, "\n");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract vendor name: look for explicit label or first meaningful non-header line
  let vendorName = "";
  const vendorLabelMatch = text.match(
    /(?:Seller|Vendor|Supplier|From)\s*(?:Name)?\s*[:\-]\s*([^\n]+)/i
  );
  if (vendorLabelMatch) {
    vendorName = vendorLabelMatch[1].trim();
  } else {
    vendorName =
      lines.find(
        (l) =>
          !/^(tax\s*invoice|invoice|original|duplicate|bill\s*to)/i.test(l) &&
          l.length > 2
      ) || "Unknown Vendor";
  }

  // Buyer name
  let buyerName = "";
  const buyerMatch = text.match(
    /(?:Buyer|Bill\s*To|Billed\s*To|Customer)\s*(?:Name)?\s*[:\-]\s*([^\n]+)/i
  );
  if (buyerMatch) {
    buyerName = buyerMatch[1].trim();
  }

  // GSTINs: try labeled extraction first, then scan all 15-char GSTIN-like tokens
  const sellerGstinMatch = text.match(
    /(?:Seller|Vendor|Supplier)\s*GSTIN\s*[:\-]?\s*([A-Z0-9]{10,16})/i
  );
  const buyerGstinMatch = text.match(
    /(?:Buyer|Customer|Recipient)\s*GSTIN\s*[:\-]?\s*([A-Z0-9]{10,16})/i
  );

  const allGstins = Array.from(
    text.toUpperCase().matchAll(/\b\d{2}[A-Z0-9]{10,14}\b/g)
  ).map((m) => m[0]);

  const validGstins = allGstins.filter((g) => GSTIN_REGEX.test(g));

  const vendorGstin = (
    sellerGstinMatch?.[1] ||
    validGstins[0] ||
    allGstins[0] ||
    ""
  )
    .trim()
    .toUpperCase();

  let buyerGstin = (buyerGstinMatch?.[1] || "").trim().toUpperCase();
  if (!buyerGstin) {
    const second = allGstins.find((g) => g !== vendorGstin);
    if (second) buyerGstin = second;
  }

  // Invoice number
  const invNoMatch = text.match(
    /(?:Invoice\s*(?:No\.?|Number|#)|Bill\s*No\.?)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]+)/i
  );
  const invoiceNumber = invNoMatch ? invNoMatch[1].trim() : "";

  // Invoice date
  const dateMatch = text.match(
    /(?:Invoice\s*Date|Date\s*of\s*Issue|Dated?)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+,?\s+\d{4})/i
  );
  const invoiceDate = dateMatch ? normalizeDate(dateMatch[1]) : "";

  // Amounts
  const taxableValue = matchFirstAmount(text, [
    /(?:Taxable\s*(?:Value|Amount)|Sub\s*Total|Subtotal)\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const cgst = matchFirstAmount(text, [
    /CGST(?:\s*@?\s*\d+(?:\.\d+)?%?)?\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const sgst = matchFirstAmount(text, [
    /(?:SGST|UTGST)(?:\s*@?\s*\d+(?:\.\d+)?%?)?\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const igst = matchFirstAmount(text, [
    /IGST(?:\s*@?\s*\d+(?:\.\d+)?%?)?\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const totalAmount = matchFirstAmount(text, [
    /(?:Grand\s*Total|Total\s*Invoice\s*Value|Net\s*Payable|Total\s*Payable|Total\s*Amount)\s*[:\-]?\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const descMatch = text.match(
    /(?:Description|Particulars|Item|Services)\s*[:\-]\s*([^\n]+)/i
  );

  return {
    vendorName,
    vendorGstin,
    buyerName,
    buyerGstin,
    invoiceNumber,
    invoiceDate,
    taxableValue,
    cgst,
    sgst,
    igst,
    totalAmount,
    currency: "INR",
    lineItemsSummary: descMatch ? descMatch[1].trim() : "",
  };
}
