"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileUp,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DEMO_INVOICE_PRESETS } from "@/data/demoInvoices";
import type { DemoInvoicePreset, InvoiceRecord } from "@/types/invoice";
import { AuditDrawer } from "./AuditDrawer";

interface SummaryStats {
  totalProcessed: number;
  ledgerCount: number;
  exceptionsCount: number;
  totalLedgerValue: number;
  totalTaxVerified: number;
}

function formatINR(val: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(val || 0);
}

export function TaxLensDashboard() {
  const [records, setRecords] = useState<InvoiceRecord[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalProcessed: 0,
    ledgerCount: 0,
    exceptionsCount: 0,
    totalLedgerValue: 0,
    totalTaxVerified: 0,
  });
  const [serverGeminiConfigured, setServerGeminiConfigured] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [showKeyModal, setShowKeyModal] = useState(false);

  const [activeTab, setActiveTab] = useState<"LEDGER" | "EXCEPTIONS" | "ALL">(
    "ALL"
  );
  const [rawText, setRawText] = useState(DEMO_INVOICE_PRESETS[0].rawText);
  const [fileName, setFileName] = useState(DEMO_INVOICE_PRESETS[0].fileName);
  const [uploadedBy, setUploadedBy] = useState(
    DEMO_INVOICE_PRESETS[0].uploadedBy
  );

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [latestRecord, setLatestRecord] = useState<InvoiceRecord | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<InvoiceRecord | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchInvoices = async () => {
    try {
      const res = await fetch("/api/invoices", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setRecords(data.records || []);
        setSummary(data.summary);
        setServerGeminiConfigured(Boolean(data.geminiConfigured));
        if (!latestRecord && data.records?.length > 0) {
          setLatestRecord(data.records[0]);
        }
      }
    } catch {
      setErrorMessage("Failed to load invoice ledger.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedKey = window.localStorage.getItem("taxlens_gemini_key") || "";
    if (savedKey) setCustomApiKey(savedKey);
    fetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runExtractionAndAudit = async (
    textToProcess: string,
    name: string,
    uploader: string
  ) => {
    setProcessing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers,
        body: JSON.stringify({
          rawText: textToProcess,
          fileName: name,
          uploadedBy: uploader,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Extraction failed");
      }

      setRecords(data.records);
      setSummary(data.summary);
      setLatestRecord(data.record);
      setStatusMessage(
        data.record.route === "LEDGER"
          ? `Verified & posted ${data.record.extracted.invoiceNumber || name} to Clean Ledger.`
          : `Flagged ${data.record.extracted.invoiceNumber || name} -> Exceptions (${data.record.issues.length} issue${data.record.issues.length === 1 ? "" : "s"}).`
      );
      if (data.record.route === "EXCEPTIONS") {
        setActiveTab("EXCEPTIONS");
      } else {
        setActiveTab("LEDGER");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to process invoice"
      );
    } finally {
      setProcessing(false);
    }
  };

  const handlePresetClick = async (preset: DemoInvoicePreset) => {
    setRawText(preset.rawText);
    setFileName(preset.fileName);
    setUploadedBy(preset.uploadedBy);
    await runExtractionAndAudit(
      preset.rawText,
      preset.fileName,
      preset.uploadedBy
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessing(true);
    setErrorMessage(null);
    setStatusMessage("Extracting text from uploaded document...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const parseRes = await fetch("/api/parse-pdf", {
        method: "POST",
        body: formData,
      });
      const parseData = await parseRes.json();
      if (!parseRes.ok) {
        throw new Error(parseData.error || "Could not parse uploaded file");
      }

      setRawText(parseData.rawText);
      setFileName(parseData.fileName);
      await runExtractionAndAudit(
        parseData.rawText,
        parseData.fileName,
        uploadedBy
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload file"
      );
      setProcessing(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleApproveOverride = async (id: string, note: string) => {
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrideNote: note }),
    });
    const data = await res.json();
    if (res.ok && data.record) {
      setSelectedRecord(data.record);
      if (latestRecord?.id === id) setLatestRecord(data.record);
      await fetchInvoices();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (selectedRecord?.id === id) setSelectedRecord(null);
      if (latestRecord?.id === id) setLatestRecord(null);
      await fetchInvoices();
    }
  };

  const handleResetDemo = async () => {
    setProcessing(true);
    try {
      const res = await fetch("/api/invoices", { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setRecords(data.records);
        setSummary(data.summary);
        setLatestRecord(data.records[0] || null);
        setSelectedRecord(null);
        setStatusMessage("Demo ledger reset to initial state.");
        setErrorMessage(null);
      }
    } finally {
      setProcessing(false);
    }
  };

  const saveGeminiKey = (e: React.FormEvent) => {
    e.preventDefault();
    window.localStorage.setItem("taxlens_gemini_key", customApiKey.trim());
    setShowKeyModal(false);
  };

  const visibleRecords =
    activeTab === "ALL"
      ? records
      : records.filter((r) => r.route === activeTab);

  const geminiActive = serverGeminiConfigured || Boolean(customApiKey.trim());

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  TaxLens AI
                </h1>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  AI Reads · Code Verifies
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Indian GST Invoice Extractor &amp; Deterministic Compliance
                Audit Ledger
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowKeyModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                geminiActive
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {geminiActive ? (
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              )}
              {geminiActive
                ? "Gemini 2.5 Flash Active"
                : "Deterministic NLP (Add Gemini Key)"}
            </button>

            <button
              onClick={handleResetDemo}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Invoices Processed
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {summary.totalProcessed}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {summary.ledgerCount} verified · {summary.exceptionsCount} flagged
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Clean Ledger Value
            </div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-700">
              {formatINR(summary.totalLedgerValue)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Auto-posted after 8 audit rules
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Verified GST Input Tax
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {formatINR(summary.totalTaxVerified)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              CGST + SGST + IGST combined
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Exception Queue
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold ${
                summary.exceptionsCount > 0
                  ? "text-rose-600"
                  : "text-emerald-600"
              }`}
            >
              {summary.exceptionsCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Blocked for accountant review
            </div>
          </div>
        </section>

        {/* Intake + Live Audit Result */}
        <section className="grid gap-6 lg:grid-cols-12">
          {/* Left: Upload & 1-Click Presets */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  1. Upload or Test GST Invoice
                </h2>
                <p className="text-xs text-slate-500">
                  Try a 1-click sample invoice, upload a PDF/TXT, or paste text
                  below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                <FileUp className="h-4 w-4" />
                Upload PDF / TXT
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* 1-Click Demo Presets */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              {DEMO_INVOICE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={processing}
                  onClick={() => handlePresetClick(preset)}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-slate-400 hover:bg-slate-100/80 disabled:opacity-50"
                >
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                      preset.id === "demo-anomaly"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {preset.badge}
                  </span>
                  <span className="mt-2 text-xs font-semibold text-slate-900">
                    {preset.label}
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-slate-500">
                    {preset.description}
                  </span>
                </button>
              ))}
            </div>

            {/* Editable Invoice Text + Metadata */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  File Reference
                </label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Uploaded By
                </label>
                <input
                  type="email"
                  value={uploadedBy}
                  onChange={(e) => setUploadedBy(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Raw Invoice Text (editable)
              </label>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                placeholder="Paste GST invoice text here or upload a PDF..."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                {errorMessage && (
                  <span className="font-medium text-rose-600">
                    {errorMessage}
                  </span>
                )}
                {!errorMessage && statusMessage && (
                  <span className="font-medium text-emerald-700">
                    {statusMessage}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={processing || rawText.trim().length < 10}
                onClick={() =>
                  runExtractionAndAudit(rawText, fileName, uploadedBy)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <Cpu className="h-4 w-4" />
                {processing
                  ? "Extracting & Auditing..."
                  : "Extract & Run Audit"}
              </button>
            </div>
          </div>

          {/* Right: Latest Audit Inspection */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  2. Live Audit Verdict
                </h2>
                {latestRecord && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      latestRecord.route === "EXCEPTIONS"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {latestRecord.route === "EXCEPTIONS" ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {latestRecord.route === "EXCEPTIONS"
                      ? "NEEDS REVIEW"
                      : "LEDGER VERIFIED"}
                  </span>
                )}
              </div>

              {latestRecord ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {latestRecord.extracted.vendorName}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500">
                          GSTIN:{" "}
                          {latestRecord.extracted.vendorGstin || "MISSING"} ·{" "}
                          {latestRecord.vendorStateName}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-slate-900">
                          {formatINR(latestRecord.extracted.totalAmount)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          #{latestRecord.extracted.invoiceNumber || "—"}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-200 pt-2.5 text-center text-[11px]">
                      <div>
                        <div className="text-slate-500">Taxable</div>
                        <div className="font-semibold text-slate-800">
                          {formatINR(latestRecord.extracted.taxableValue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">CGST</div>
                        <div className="font-semibold text-slate-800">
                          {formatINR(latestRecord.extracted.cgst)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">SGST</div>
                        <div className="font-semibold text-slate-800">
                          {formatINR(latestRecord.extracted.sgst)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">IGST</div>
                        <div className="font-semibold text-slate-800">
                          {formatINR(latestRecord.extracted.igst)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {latestRecord.checks.map((check) => (
                      <div
                        key={check.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/50 px-3 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          {check.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                          )}
                          <span className="truncate font-medium text-slate-800">
                            {check.rule}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-semibold ${
                            check.passed ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {check.passed ? "PASS" : "FAIL"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-10 text-center text-xs text-slate-400">
                  Select a sample invoice or upload a PDF to inspect its live
                  audit trail.
                </div>
              )}
            </div>

            {latestRecord && (
              <button
                type="button"
                onClick={() => setSelectedRecord(latestRecord)}
                className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-900 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Inspect Full Audit Trail &amp; Actions
              </button>
            )}
          </div>
        </section>

        {/* Ledger & Exceptions Table */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("ALL")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "ALL"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                All ({records.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("LEDGER")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "LEDGER"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Verified Ledger ({summary.ledgerCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("EXCEPTIONS")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "EXCEPTIONS"
                    ? "bg-rose-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Exceptions ({summary.exceptionsCount})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="/api/export?route=LEDGER"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Ledger CSV
              </a>
              <a
                href="/api/export?route=EXCEPTIONS"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Exceptions CSV
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Vendor &amp; GSTIN</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Supply</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-8 text-center text-slate-400"
                    >
                      Loading audit ledger...
                    </td>
                  </tr>
                ) : visibleRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-8 text-center text-slate-400"
                    >
                      No invoices in this view yet.
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => {
                    const gstTotal =
                      (rec.extracted.cgst || 0) +
                      (rec.extracted.sgst || 0) +
                      (rec.extracted.igst || 0);
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedRecord(rec)}
                        className="cursor-pointer transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {rec.extracted.vendorName || "Unknown Vendor"}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {rec.extracted.vendorGstin || "NO GSTIN"} ·{" "}
                            {rec.vendorStateName}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">
                            {rec.extracted.invoiceNumber || "—"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {rec.extracted.invoiceDate || "Invalid date"}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {rec.supplyType.replace("_", "-")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                          {formatINR(rec.extracted.taxableValue)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                          {formatINR(gstTotal)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900">
                          {formatINR(rec.extracted.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          {rec.route === "EXCEPTIONS" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                              <AlertTriangle className="h-3 w-3" />
                              {rec.issues.length} Issue
                              {rec.issues.length === 1 ? "" : "s"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              {rec.status === "OVERRIDDEN_APPROVED"
                                ? "Approved"
                                : "Verified"}
                            </span>
                          )}
                        </td>
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleDelete(rec.id)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Delete invoice"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Audit Detail Drawer */}
      <AuditDrawer
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onApproveOverride={handleApproveOverride}
      />

      {/* Optional Gemini Key Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveGeminiKey}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Configure Optional Gemini API Key
            </h3>
            <p className="mt-1.5 text-xs text-slate-500">
              TaxLens AI works out of the box using its Deterministic NLP
              Engine. Add a Gemini key below to enable live{" "}
              <code className="rounded bg-slate-100 px-1">
                gemini-2.5-flash
              </code>{" "}
              extraction in your browser session.
            </p>
            <input
              type="password"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Save Key
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
