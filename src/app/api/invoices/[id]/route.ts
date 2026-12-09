import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { approveExceptionOverride, deleteInvoice } from "@/lib/storage";

const OverrideSchema = z.object({
  overrideNote: z.string().min(2, "Please provide a short reviewer note"),
});

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const parsed = OverrideSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid override note" },
        { status: 400 }
      );
    }

    const updated = approveExceptionOverride(
      context.params.id,
      parsed.data.overrideNote
    );
    if (!updated) {
      return NextResponse.json(
        { error: "Invoice record not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ record: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to approve override";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  const removed = deleteInvoice(context.params.id);
  if (!removed) {
    return NextResponse.json(
      { error: "Invoice record not found" },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
