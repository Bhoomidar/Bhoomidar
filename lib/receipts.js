import { createAdminClient } from "@/lib/supabase/admin";

// SERVER ONLY. Payment receipts: one row for every payment a partner made.
// The table is never reachable from the browser (row level security, no policy), so every
// read here is done for a caller that has already been checked (the admin, or the partner themselves).

const KIND_TEXT = {
  joining: "Joining amount",
  deposit: "Joining amount (deposit)",
  credit_part: "Joining amount (part payment)",
  credit_final: "Joining amount (balance cleared)",
};

export const receiptNo = (n) => `BHR-${String(n).padStart(6, "0")}`;

// A partner's receipts, newest first, in the shape the pages and the PDF need.
// `partner` = { name, code, phone, email }, printed on every receipt.
export async function getReceipts(partnerId, partner) {
  if (!/^[0-9a-f-]{36}$/i.test(String(partnerId))) return [];
  const { data, error } = await createAdminClient()
    .from("payment_receipts")
    .select("id, receipt_no, amount, kind, note, received_at, voided_at")
    .eq("partner_id", partnerId)
    .order("received_at", { ascending: false })
    .order("receipt_no", { ascending: false });
  if (error) {
    // Most likely the migration (supabase/031_payment_receipts.sql) has not been applied yet.
    console.error("receipts: read:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    no: receiptNo(r.receipt_no),
    amount: Number(r.amount),
    for: KIND_TEXT[r.kind] ?? "Joining amount",
    note: r.note || "",
    receivedAt: r.received_at,
    voided: !!r.voided_at,
    partner: {
      name: partner?.name || "Partner",
      code: partner?.code || "",
      phone: partner?.phone || "",
      email: partner?.email || "",
    },
  }));
}

// Called right after a payment is saved. A failure here must not undo the payment, so it is only logged.
export async function recordReceipt(partnerId, amount, kind, note) {
  const rupees = Math.round(Number(amount));
  if (!(rupees > 0)) return;
  const { error } = await createAdminClient()
    .from("payment_receipts")
    .insert({ partner_id: partnerId, amount: rupees, kind, note: String(note ?? "").trim().slice(0, 200) || null });
  if (error) console.error("receipts: save:", error.message);
}

// The payments were reversed (partner marked unpaid again): their receipts are cancelled, not deleted.
export async function voidReceipts(partnerId) {
  const { error } = await createAdminClient()
    .from("payment_receipts")
    .update({ voided_at: new Date().toISOString() })
    .eq("partner_id", partnerId)
    .is("voided_at", null);
  if (error) console.error("receipts: void:", error.message);
}
