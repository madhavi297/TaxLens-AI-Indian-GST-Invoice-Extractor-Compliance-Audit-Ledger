"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldCheck,
  X,
} from "lucide-react";
import type { InvoiceRecord } from "@/types/invoice";

interface AuditDrawerProps {
  record: InvoiceRecord | null;
  onClose: () => void;
  onApproveOverride: (id: string, note: string) => Promise<void>;
}

function formatINR(val: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(val || 0);
}

export function AuditDrawer({
  record,
  onClose,
  onApproveOverride,
}: AuditDrawerProps) {
  const [overrideNote, setOverrideNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!record) return null;

  const isException = record.route === "EXCEPTIONS";

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideNote.trim()) return;
    setSaving(true);
    try {
      await onApproveOverride(record.id, overrideNote.trim());
      setOverrideNote("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-600" />
              <h2 className="text-lg font-semibold text-slate-900">
                {record.extracted.vendorName || "Invoice Audit Detail"}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {record.fileName} · Processed via{" "}
              <span className="font-medium text-slate-700">
                {record.extractionEngine}
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Status Banner */}
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              isException
                ? "border-rose-200 bg-rose-50"
                : "border-emerald-200 bg-emerald-50"
            }`}
          >
            {isException ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            ) : (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            )}
            <div className="text-sm">
              <div className="font-semibold text-slate-900">
                {record.status === "VERIFIED"
                  ? "Verified & Posted to Clean Ledger"
                  : record.status === "OVERRIDDEN_APPROVED"
                    ? "Manually Approved & Moved to Ledger"
                    : `Flagged for Exception Review (${record.issues.length} issue${record.issues.length === 1 ? "" : "s"})`}
              </div>
              {record.overrideNote && (
                <p className="mt-1 text-xs text-emerald-800">
                  Reviewer note: {record.overrideNote}
                </p>
              )}
              {isException && (
                <p className="mt-1 text-xs text-rose-700">
                  Deterministic checks blocked auto-posting. Review the failed
                  rules below or approve with an audit note.
                </p>
              )}
            </div>
          </div>

          {/* Extracted Fields */}
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Extracted Tax & Party Fields
            </h3>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Seller GSTIN</div>
                <div className="font-mono font-medium text-slate-900">
                  {record.extracted.vendorGstin || "—"}
                </div>
                <div className="text-xs text-slate-500">
                  {record.vendorStateName}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Buyer GSTIN</div>
                <div className="font-mono font-medium text-slate-900">
                  {record.extracted.buyerGstin || "Not specified"}
                </div>
                <div className="text-xs text-slate-500">
                  {record.buyerStateName}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Invoice Number</div>
                <div className="font-medium text-slate-900">
                  {record.extracted.invoiceNumber || "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Invoice Date</div>
                <div className="font-medium text-slate-900">
                  {record.extracted.invoiceDate || "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Supply Type</div>
                <div className="font-medium text-slate-900">
                  {record.supplyType.replace("_", "-")}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Uploaded By</div>
                <div className="truncate font-medium text-slate-900">
                  {record.uploadedBy}
                </div>
              </div>
            </div>

            {/* Monetary breakdown */}
            <div className="mt-3 grid grid-cols-5 gap-2 rounded-xl border border-slate-200 bg-white p-3 text-center text-xs">
              <div>
                <div className="text-slate-500">Taxable</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {formatINR(record.extracted.taxableValue)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">CGST</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {formatINR(record.extracted.cgst)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">SGST</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {formatINR(record.extracted.sgst)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">IGST</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {formatINR(record.extracted.igst)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-900 py-1 text-white">
                <div className="text-slate-300">Grand Total</div>
                <div className="mt-0.5 font-semibold">
                  {formatINR(record.extracted.totalAmount)}
                </div>
              </div>
            </div>
          </div>

          {/* Deterministic Rule Checks */}
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Deterministic Audit Trail ({record.checks.length} Checks)
            </h3>
            <div className="space-y-2">
              {record.checks.map((check) => (
                <div
                  key={check.id}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${
                    check.passed
                      ? "border-slate-200 bg-white"
                      : "border-rose-200 bg-rose-50/70"
                  }`}
                >
                  {check.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <div className="font-medium text-slate-900">
                      {check.rule}
                    </div>
                    <div
                      className={`text-xs ${
                        check.passed ? "text-slate-500" : "text-rose-700"
                      }`}
                    >
                      {check.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Human-in-the-loop override form */}
          {isException && (
            <form
              onSubmit={handleOverride}
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-4"
            >
              <h4 className="text-sm font-semibold text-amber-950">
                Human-in-the-Loop Exception Override
              </h4>
              <p className="mt-1 text-xs text-amber-800">
                If you verified the physical invoice and want to move this
                record to the Clean Ledger, record an audit note below.
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  required
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                  placeholder="e.g., Confirmed credit note issued by vendor"
                  className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? "Approving..." : "Approve to Ledger"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
