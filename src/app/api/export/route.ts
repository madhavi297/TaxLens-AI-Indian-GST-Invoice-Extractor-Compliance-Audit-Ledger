import { NextRequest, NextResponse } from "next/server";
import { getInvoices } from "@/lib/storage";

function csvCell(value: string | number): string {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const route = req.nextUrl.searchParams.get("route")?.toUpperCase();
  const all = getInvoices();
  const filtered =
    route === "LEDGER" || route === "EXCEPTIONS"
      ? all.filter((r) => r.route === route)
      : all;

  const headers = [
    "Processed at",
    "Vendor",
    "Vendor GSTIN",
    "Vendor state code",
    "Invoice no",
    "Invoice date",
    "Taxable value",
    "CGST",
    "SGST",
    "IGST",
    "Total",
    "Uploaded by",
    "Status",
    "Issues",
  ];

  const rows = filtered.map((r) => [
    r.processedAt,
    r.extracted.vendorName,
    r.extracted.vendorGstin,
    r.vendorStateCode,
    r.extracted.invoiceNumber,
    r.extracted.invoiceDate,
    r.extracted.taxableValue,
    r.extracted.cgst,
    r.extracted.sgst,
    r.extracted.igst,
    r.extracted.totalAmount,
    r.uploadedBy,
    r.status,
    r.issues.join("; "),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");

  const fileSlug = route ? route.toLowerCase() : "all-invoices";
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="taxlens-${fileSlug}.csv"`,
    },
  });
}
