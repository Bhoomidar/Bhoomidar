import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/adminAuth";
import { createClient } from "@/lib/supabase/server";
import { mimeOfName, readAadhaarDoc } from "@/lib/aadhaarDoc";

// Shows a partner's Aadhaar card. Only the admin, or the partner whose card it is, may open it.
// The file is never given a public address and is never cached.
export async function GET(_request, { params }) {
  const { id } = await params;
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
    const doc = await readAadhaarDoc(id);
    const mime = doc && mimeOfName(doc.name);
    if (!doc || !mime) return new NextResponse("No Aadhaar card uploaded.", { status: 404 });
    return new NextResponse(doc.bytes, {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="aadhaar-card.${doc.name.split(".").pop()}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (err) {
    console.error("Aadhaar card read error:", err?.message || err);
    return new NextResponse("Could not open the file.", { status: 500 });
  }
}
