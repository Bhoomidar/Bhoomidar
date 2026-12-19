import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_BYTES, deleteAadhaarDoc, saveAadhaarDoc, sniffType } from "@/lib/aadhaarDoc";

// The logged-in partner, taken from the session. The id never comes from the request.
async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// Upload or replace the partner's own Aadhaar card (JPG, PNG, WebP or PDF, up to 5 MB).
export async function POST(request) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  try {
    const incoming = await request.formData();
    const file = incoming.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "The file must be under 5 MB." }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniffType(bytes);
    if (!type) {
      return NextResponse.json({ error: "Please choose a JPG, PNG, WebP or PDF file." }, { status: 400 });
    }

    await saveAadhaarDoc(userId, bytes, type);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Aadhaar card upload error:", err?.message || err);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}

// Remove the partner's own Aadhaar card.
export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  try {
    await deleteAadhaarDoc(userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Aadhaar card remove error:", err?.message || err);
    return NextResponse.json({ error: "Could not remove the file." }, { status: 500 });
  }
}
