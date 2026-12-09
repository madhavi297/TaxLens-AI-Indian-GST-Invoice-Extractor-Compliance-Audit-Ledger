import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TaxLens AI · GST Invoice Extractor & Compliance Audit Ledger",
  description:
    "AI reads unstructured Indian GST invoices; deterministic audit rules verify GSTINs, intra/inter-state tax logic, and grand totals before posting to Ledger or Exceptions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
