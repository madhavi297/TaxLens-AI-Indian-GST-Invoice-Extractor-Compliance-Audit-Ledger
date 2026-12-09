import { NextRequest, NextResponse } from "next/server";
import { extractTextFromInvoiceFile } from "@/lib/pdfParser";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF or TXT invoice file." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File exceeds 5 MB limit." },
        { status: 400 }
      );
    }

    const rawText = await extractTextFromInvoiceFile(file);
    return NextResponse.json({
      fileName: file.name,
      rawText,
      characters: rawText.length,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse invoice file";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
