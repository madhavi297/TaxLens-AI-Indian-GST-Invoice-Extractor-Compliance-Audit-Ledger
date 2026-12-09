# TaxLens AI — Indian GST Invoice Extractor & Compliance Audit Ledger

> **Core Engineering Principle:** *AI reads unstructured documents; deterministic code verifies every tax rule.*

**TaxLens AI** is a full-stack FinTech compliance web application (plus an n8n companion workflow) that extracts structured fields from Indian GST tax invoices (PDF/TXT) and automatically audits them before posting to an accounting ledger.

Instead of trusting an LLM to do tax arithmetic or GSTIN validation silently, TaxLens AI separates **extraction** from **verification**:
1. **Unstructured Extraction:** Uses **Google Gemini 2.5 Flash** (`@google/genai` with strict JSON schema) or a built-in **Deterministic NLP Fallback Parser** (zero API key required for live demos).
2. **8-Rule Deterministic GST Audit Engine:**
   - Seller 15-character GSTIN regex verification + state code resolution
   - Buyer GSTIN regex verification + state code resolution
   - Invoice number & ISO date validation
   - Tax head exclusivity (`IGST` cannot coexist with `CGST`/`SGST`)
   - `CGST === SGST` symmetry check
   - **Place of Supply rule:** Same-state GSTINs must charge `CGST + SGST`; cross-state GSTINs must charge `IGST`
   - Grand total arithmetic integrity (`Taxable + CGST + SGST + IGST ≈ Total`)
   - Duplicate invoice number guard per Seller GSTIN
3. **Split Routing + Human-in-the-Loop Override:**
   - Clean invoices auto-post to the **Verified Ledger**.
   - Faulty invoices are quarantined in **Exceptions** with exact rule failure explanations, where a finance reviewer can inspect the audit trail and approve an override with an audit note.
   - One-click **CSV Export** for both Ledger and Exceptions.

---

## Architecture

```
PDF / TXT Upload or 1-Click Sample Invoice
        │
        ▼
  POST /api/parse-pdf (unpdf)
        │
        ▼
  POST /api/invoices ──► Extractor (Gemini 2.5 Flash or Deterministic NLP Fallback)
        │
        ▼
  Deterministic GST Audit Engine (8 Compliance & Math Rules)
        │
        ├── 0 Issues  ──► Verified Ledger (Auto-Posted + CSV Export)
        │
        └── 1+ Issues ──► Exceptions Queue (Blocked + Human-in-the-Loop Override)
```

---

## Tech Stack
- **Frontend & API:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Lucide Icons
- **AI & Parsing:** Google Gemini (`@google/genai`), `unpdf` (PDF text extraction), Zod
- **Automation Blueprint:** Sanitized n8n workflow included at `n8n/taxlens-gst-auditor.workflow.json`

---

## Local Development & Verification

```bash
npm install
cp .env.example .env.local   # Optional: add GEMINI_API_KEY
npm test
npm run build
npm run dev
```

Open `http://localhost:3000`.

---

## Deploy to GitHub & Vercel

```bash
git add .
git commit -m "feat: TaxLens AI GST invoice extractor and audit ledger"
git branch -M main
git remote add origin https://github.com/<your-username>/taxlens-ai.git
git push -u origin main
```

Deploy to Vercel in one command:
```bash
npx vercel --prod
```

*(Optionally set `GEMINI_API_KEY` in Vercel Environment Variables—or test immediately without any key using the built-in Deterministic NLP Engine.)*

---

## Ready-to-Post LinkedIn Showcase Draft

> Built **TaxLens AI** — an AI-powered Indian GST Invoice Extractor & Compliance Audit Ledger!
>
> One rule I wanted to prove with this build: **AI should read unstructured documents, while deterministic code verifies the math and compliance rules.**
>
> Here is how it works:
> 1. Upload any GST invoice PDF (or test with built-in intra-state, inter-state, and faulty invoices).
> 2. **Gemini 2.5 Flash** (with a zero-key deterministic NLP fallback) extracts Seller/Buyer GSTINs, invoice metadata, and tax amounts into a strict JSON schema.
> 3. An **8-rule TypeScript Audit Engine** verifies 15-char GSTIN structure, Place of Supply (`CGST+SGST` vs `IGST`), `CGST == SGST` symmetry, duplicate invoices, and grand total math.
> 4. Clean invoices post straight to the **Verified Ledger**; anomalies are blocked in **Exceptions** for human-in-the-loop review and CSV export.
>
> Live Demo: <your-vercel-url>
> GitHub Repo: <your-github-url>
>
> #FinTech #GenAI #NextJS #TypeScript #Automation #n8n #BuildInPublic
