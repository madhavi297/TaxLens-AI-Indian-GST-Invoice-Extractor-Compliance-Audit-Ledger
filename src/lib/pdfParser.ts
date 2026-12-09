import { extractText } from "unpdf";

export async function extractTextFromInvoiceFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (name.endsWith(".pdf")) {
    const result = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    const text = Array.isArray(result.text)
      ? result.text.join("\n")
      : String(result.text || "");
    if (!text.trim()) {
      throw new Error(
        "No selectable text found in PDF. Please upload a text-based PDF or paste the invoice text."
      );
    }
    return text.trim();
  }

  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv")) {
    const text = new TextDecoder("utf-8").decode(buffer).trim();
    if (!text) {
      throw new Error("Uploaded text file is empty.");
    }
    return text;
  }

  throw new Error("Unsupported file type. Please upload a .pdf or .txt file.");
}
