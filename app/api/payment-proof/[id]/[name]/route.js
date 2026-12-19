import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/adminAuth";
import { createClient } from "@/lib/supabase/server";
import { mimeOfName, readPaymentProof } from "@/lib/paymentProof";

// Shows a payment proof. Only the admin, or the partner who uploaded it, may open it. Never cached.
export async function GET(_request, { params }) {
  const { id, name } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return new NextResponse("Not found", { status: 404 });

  let allowed = !!(await getAdmin());
  if (!allowed) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    allowed = user?.id === id;
  }
  if (!allowed) return new NextResponse("Not authorised", { status: 401 });

  try {
    const mime = mimeOfName(name);
    const bytes = mime ? await readPaymentProof(id, name) : null;
    if (!bytes) return new NextResponse("File not found.", { status: 404 });
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="payment-proof.${name.split(".").pop()}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (err) {
    console.error("Payment proof read error:", err?.message || err);
    return new NextResponse("Could not open the file.", { status: 500 });
  }
}
