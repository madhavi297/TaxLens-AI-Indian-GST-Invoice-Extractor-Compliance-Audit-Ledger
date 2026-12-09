import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditGstInvoice } from "@/lib/gst/auditor";
import { extractInvoiceFields } from "@/lib/gst/extractor";
import { addInvoice, getInvoices, resetInvoices } from "@/lib/storage";
import type { InvoiceRecord } from "@/types/invoice";

const ProcessInvoiceSchema = z.object({
  rawText: z.string().min(10, "Invoice text must be at least 10 characters"),
  fileName: z.string().optional().default("uploaded-invoice.pdf"),
  uploadedBy: z.string().optional().default("analyst@company.in"),
});

function summarize(records: InvoiceRecord[]) {
  const ledger = records.filter((r) => r.route === "LEDGER");
  const exceptions = records.filter((r) => r.route === "EXCEPTIONS");
  const totalLedgerValue = ledger.reduce(
    (sum, r) => sum + (r.extracted.totalAmount || 0),
    0
  );
  const totalTaxVerified = ledger.reduce(
    (sum, r) =>
      sum +
      (r.extracted.cgst || 0) +
      (r.extracted.sgst || 0) +
      (r.extracted.igst || 0),
    0
  );
  return {
    totalProcessed: records.length,
    ledgerCount: ledger.length,
    exceptionsCount: exceptions.length,
    totalLedgerValue: Math.round(totalLedgerValue * 100) / 100,
    totalTaxVerified: Math.round(totalTaxVerified * 100) / 100,
  };
}

export async function GET() {
  const records = getInvoices();
  return NextResponse.json({
    records,
    summary: summarize(records),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ProcessInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload" },
        { status: 400 }
      );
    }

    const userApiKey = req.headers.get("x-gemini-api-key") || undefined;
    const { rawText, fileName, uploadedBy } = parsed.data;

    const extraction = await extractInvoiceFields(rawText, userApiKey);
    const existing = getInvoices();
    const audit = auditGstInvoice(extraction.extracted, existing);

    const record: InvoiceRecord = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      processedAt: new Date().toISOString(),
      uploadedBy: uploadedBy.trim() || "analyst@company.in",
      fileName: fileName.trim() || "invoice.pdf",
      extractionEngine: extraction.engine,
      extracted: extraction.extracted,
      ...audit,
    };

    const records = addInvoice(record);

    return NextResponse.json(
      {
        record,
        note: extraction.note,
        records,
        summary: summarize(records),
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process invoice";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  const records = resetInvoices();
  return NextResponse.json({
    records,
    summary: summarize(records),
  });
}
