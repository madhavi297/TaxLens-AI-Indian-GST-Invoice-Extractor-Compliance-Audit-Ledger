import type { DemoInvoicePreset } from "@/types/invoice";

export const DEMO_INVOICE_PRESETS: DemoInvoicePreset[] = [
  {
    id: "demo-intra-state",
    label: "Intra-State Invoice (Valid)",
    badge: "PASS · CGST+SGST",
    description: "Maharashtra seller -> Maharashtra buyer, 18% split 9% CGST + 9% SGST",
    fileName: "INV-MH-2026-0142.pdf",
    uploadedBy: "accounts@taxlens-demo.in",
    rawText: `TAX INVOICE
Seller Name: Sahyadri Cloud Systems Pvt Ltd
Seller GSTIN: 27AABCS1429B1Z5
Address: Baner Road, Pune, Maharashtra 411045

Buyer Name: Konkan Retail Analytics LLP
Buyer GSTIN: 27AADCK8821M1Z2
Place of Supply: Maharashtra (27)

Invoice Number: SCS/2026/0142
Invoice Date: 2026-11-18
Description: Annual Cloud Infrastructure & API Gateway Subscription

Taxable Value: ₹85,000.00
CGST @ 9%: ₹7,650.00
SGST @ 9%: ₹7,650.00
IGST @ 0%: ₹0.00
Grand Total: ₹1,00,300.00`,
  },
  {
    id: "demo-inter-state",
    label: "Inter-State Invoice (Valid)",
    badge: "PASS · IGST",
    description: "Karnataka seller -> Maharashtra buyer, 18% IGST charged cleanly",
    fileName: "INV-KA-2026-0891.pdf",
    uploadedBy: "finance@taxlens-demo.in",
    rawText: `TAX INVOICE
Seller Name: Kaveri Precision Robotics Pvt Ltd
Seller GSTIN: 29AAACK4910N1Z8
Address: Electronic City Phase 1, Bengaluru, Karnataka 560100

Buyer Name: Konkan Retail Analytics LLP
Buyer GSTIN: 27AADCK8821M1Z2
Place of Supply: Maharashtra (27)

Invoice Number: KPR-26-0891
Invoice Date: 2026-11-24
Description: Warehouse Barcode Scanner Hardware Batch (12 Units)

Taxable Value: ₹1,20,000.00
CGST @ 0%: ₹0.00
SGST @ 0%: ₹0.00
IGST @ 18%: ₹21,600.00
Grand Total: ₹1,41,600.00`,
  },
  {
    id: "demo-anomaly",
    label: "Faulty Invoice (Audit Exceptions)",
    badge: "FAIL · 3+ ERRORS",
    description: "Malformed GSTIN, mixed IGST+CGST/SGST, and grand total mismatch",
    fileName: "INV-ERR-2026-0099.pdf",
    uploadedBy: "ops@taxlens-demo.in",
    rawText: `TAX INVOICE
Seller Name: Apex Freight Logistics
Seller GSTIN: 27AB1234INVALID
Address: Andheri East, Mumbai, Maharashtra 400069

Buyer Name: Konkan Retail Analytics LLP
Buyer GSTIN: 27AADCK8821M1Z2

Invoice Number: AFL-0099
Invoice Date: 2026-12-01
Description: Express Inter-City Freight & Handling Charges

Taxable Value: ₹40,000.00
CGST @ 9%: ₹3,600.00
SGST @ 9%: ₹3,200.00
IGST @ 18%: ₹7,200.00
Grand Total: ₹50,000.00`,
  },
];
