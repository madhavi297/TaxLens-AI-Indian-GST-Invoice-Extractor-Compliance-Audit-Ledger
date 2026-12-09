import { z } from "zod";

export const ExtractedInvoiceSchema = z.object({
  vendorName: z.string().default(""),
  vendorGstin: z.string().default(""),
  buyerName: z.string().default(""),
  buyerGstin: z.string().default(""),
  invoiceNumber: z.string().default(""),
  invoiceDate: z.string().default(""),
  taxableValue: z.number().nonnegative().default(0),
  cgst: z.number().nonnegative().default(0),
  sgst: z.number().nonnegative().default(0),
  igst: z.number().nonnegative().default(0),
  totalAmount: z.number().nonnegative().default(0),
  currency: z.string().default("INR"),
  lineItemsSummary: z.string().default(""),
});

export type ExtractedInvoice = z.infer<typeof ExtractedInvoiceSchema>;

export interface AuditCheck {
  id: string;
  rule: string;
  passed: boolean;
  severity: "error" | "warning" | "info";
  detail: string;
}

export type AuditStatus = "VERIFIED" | "NEEDS_REVIEW" | "OVERRIDDEN_APPROVED";
export type LedgerRoute = "LEDGER" | "EXCEPTIONS";
export type ExtractionEngine = "gemini-2.5-flash" | "deterministic-nlp";

export interface InvoiceRecord {
  id: string;
  processedAt: string;
  uploadedBy: string;
  fileName: string;
  extractionEngine: ExtractionEngine;
  extracted: ExtractedInvoice;
  vendorStateCode: string;
  vendorStateName: string;
  buyerStateCode: string;
  buyerStateName: string;
  supplyType: "INTRA_STATE" | "INTER_STATE" | "UNKNOWN";
  status: AuditStatus;
  route: LedgerRoute;
  checks: AuditCheck[];
  issues: string[];
  overrideNote?: string;
}

export interface DemoInvoicePreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  fileName: string;
  uploadedBy: string;
  rawText: string;
}
