import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_BYTES, deletePaymentProof, savePaymentProof, sniffType } from "@/lib/paymentProof";

// The logged-in partner, taken from the session. The id never comes from the request.
async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// The partner adds proof of a payment they made (JPG, PNG, WebP or PDF, up to 5 MB).
export async function POST(request) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  try {
    const incoming = await request.formData();
    const file = incoming.get("file");
    if (!file || typeof file === "string") return NextResponse.json({ error: "No file provided." }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "The file must be under 5 MB." }, { status: 400 });

    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniffType(bytes);
    if (!type) return NextResponse.json({ error: "Please choose a JPG, PNG, WebP or PDF file." }, { status: 400 });

    const res = await savePaymentProof(userId, bytes, type);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Payment proof upload error:", err?.message || err);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}

// The partner removes one of their own files.
export async function DELETE(request) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  try {
    const ok = await deletePaymentProof(userId, request.nextUrl.searchParams.get("name"));
    if (!ok) return NextResponse.json({ error: "File not found." }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Payment proof remove error:", err?.message || err);
    return NextResponse.json({ error: "Could not remove the file." }, { status: 500 });
  }
}
