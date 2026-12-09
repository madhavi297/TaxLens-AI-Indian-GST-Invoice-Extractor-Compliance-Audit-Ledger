import fs from "node:fs";
import path from "node:path";
import type { InvoiceRecord } from "@/types/invoice";
import { auditGstInvoice } from "./gst/auditor";

function buildSeedRecords(): InvoiceRecord[] {
  const seed1Extracted = {
    vendorName: "Deccan Fiber Networks Pvt Ltd",
    vendorGstin: "27AAACD3312K1Z4",
    buyerName: "Konkan Retail Analytics LLP",
    buyerGstin: "27AADCK8821M1Z2",
    invoiceNumber: "DFN/2026/0071",
    invoiceDate: "2026-11-05",
    taxableValue: 25000,
    cgst: 2250,
    sgst: 2250,
    igst: 0,
    totalAmount: 29500,
    currency: "INR",
    lineItemsSummary: "Dedicated Leased Line Fiber Connectivity (Nov 2026)",
  };
  const audit1 = auditGstInvoice(seed1Extracted, []);

  const seed2Extracted = {
    vendorName: "Metro Courier & Cargo Services",
    vendorGstin: "07AAACM9182R1Z1",
    buyerName: "Konkan Retail Analytics LLP",
    buyerGstin: "27AADCK8821M1Z2",
    invoiceNumber: "MCC-4410",
    invoiceDate: "2026-11-11",
    taxableValue: 15000,
    cgst: 1350,
    sgst: 1350,
    igst: 0,
    totalAmount: 17700,
    currency: "INR",
    lineItemsSummary: "Inter-state Delhi to Mumbai Air Cargo Dispatch",
  };
  const audit2 = auditGstInvoice(seed2Extracted, [
    { extracted: seed1Extracted },
  ]);

  return [
    {
      id: "inv-seed-001",
      processedAt: "2026-11-05T10:15:00.000Z",
      uploadedBy: "accounts@taxlens-demo.in",
      fileName: "DFN-2026-0071.pdf",
      extractionEngine: "gemini-2.5-flash",
      extracted: seed1Extracted,
      ...audit1,
    },
    {
      id: "inv-seed-002",
      processedAt: "2026-11-11T14:42:00.000Z",
      uploadedBy: "ops@taxlens-demo.in",
      fileName: "MCC-4410.pdf",
      extractionEngine: "deterministic-nlp",
      extracted: seed2Extracted,
      ...audit2,
    },
  ];
}

const DATA_DIR = process.env.VERCEL
  ? "/tmp/taxlens-ai-data"
  : path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "invoices.json");

const globalStore = globalThis as typeof globalThis & {
  __taxlensRecords?: InvoiceRecord[];
};

function persist(records: InvoiceRecord[]): void {
  globalStore.__taxlensRecords = records;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), "utf8");
  } catch {
    // Ignore filesystem write issues on ephemeral read-only environments
  }
}

export function getInvoices(): InvoiceRecord[] {
  if (globalStore.__taxlensRecords) {
    return globalStore.__taxlensRecords;
  }

  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        globalStore.__taxlensRecords = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to seed records
  }

  const seeded = buildSeedRecords();
  persist(seeded);
  return seeded;
}

export function addInvoice(record: InvoiceRecord): InvoiceRecord[] {
  const current = getInvoices();
  const updated = [record, ...current];
  persist(updated);
  return updated;
}

export function approveExceptionOverride(
  id: string,
  overrideNote: string
): InvoiceRecord | null {
  const current = getInvoices();
  const idx = current.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  const updatedRecord: InvoiceRecord = {
    ...current[idx],
    status: "OVERRIDDEN_APPROVED",
    route: "LEDGER",
    overrideNote: overrideNote.trim() || "Manually verified by finance reviewer",
  };

  const next = [...current];
  next[idx] = updatedRecord;
  persist(next);
  return updatedRecord;
}

export function deleteInvoice(id: string): boolean {
  const current = getInvoices();
  const next = current.filter((r) => r.id !== id);
  if (next.length === current.length) return false;
  persist(next);
  return true;
}

export function resetInvoices(): InvoiceRecord[] {
  const seeded = buildSeedRecords();
  persist(seeded);
  return seeded;
}
