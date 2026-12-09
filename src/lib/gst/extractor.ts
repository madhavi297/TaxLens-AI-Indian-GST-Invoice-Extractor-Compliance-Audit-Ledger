import { GoogleGenAI, Type } from "@google/genai";
import {
  ExtractedInvoiceSchema,
  type ExtractedInvoice,
  type ExtractionEngine,
} from "@/types/invoice";
import { parseInvoiceDeterministic } from "./fallbackParser";

export interface ExtractionOutput {
  extracted: ExtractedInvoice;
  engine: ExtractionEngine;
  note?: string;
}

const SYSTEM_PROMPT = `You extract structured accounting fields from Indian GST tax invoices.
Copy values strictly as printed on the document.
Never guess, infer, or recalculate missing/erroneous numbers: if a field is missing use "" for strings or 0 for numbers so deterministic audit checks can flag anomalies.
Normalize invoiceDate to YYYY-MM-DD when clearly readable; otherwise return "".
Return numeric amounts without commas or currency symbols.`;

export async function extractInvoiceFields(
  rawText: string,
  userApiKey?: string
): Promise<ExtractionOutput> {
  const apiKey = (userApiKey || process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return {
      extracted: parseInvoiceDeterministic(rawText),
      engine: "deterministic-nlp",
      note: "Extracted via built-in Deterministic NLP Engine (add GEMINI_API_KEY to use Gemini 2.5 Flash).",
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Extract the Indian GST invoice fields from the text below:\n\n${rawText.slice(0, 20000)}`,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vendorName: { type: Type.STRING },
            vendorGstin: { type: Type.STRING },
            buyerName: { type: Type.STRING },
            buyerGstin: { type: Type.STRING },
            invoiceNumber: { type: Type.STRING },
            invoiceDate: { type: Type.STRING },
            taxableValue: { type: Type.NUMBER },
            cgst: { type: Type.NUMBER },
            sgst: { type: Type.NUMBER },
            igst: { type: Type.NUMBER },
            totalAmount: { type: Type.NUMBER },
            currency: { type: Type.STRING },
            lineItemsSummary: { type: Type.STRING },
          },
          required: [
            "vendorName",
            "vendorGstin",
            "invoiceNumber",
            "invoiceDate",
            "taxableValue",
            "cgst",
            "sgst",
            "igst",
            "totalAmount",
          ],
        },
      },
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("Empty Gemini response");
    }

    const parsed = ExtractedInvoiceSchema.parse(JSON.parse(jsonText));
    return {
      extracted: parsed,
      engine: "gemini-2.5-flash",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini error";
    return {
      extracted: parseInvoiceDeterministic(rawText),
      engine: "deterministic-nlp",
      note: `Gemini fallback triggered (${message}); extracted with Deterministic NLP Engine.`,
    };
  }
}
