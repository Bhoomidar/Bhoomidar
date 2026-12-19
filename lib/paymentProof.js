import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_BYTES, sniffType, mimeOfName } from "@/lib/aadhaarDoc";

// SERVER ONLY. The proof of payment a partner uploads (a screenshot of the UPI payment, a bank slip, a receipt).
// Kept in a PRIVATE Supabase Storage bucket like the Aadhaar card: the only way to open a file is
// /api/payment-proof/[id]/[name], which checks that the viewer is the admin or the partner themselves.
// Files live at  <partner id>/proof-<time>-<random>.<ext>, at most MAX_FILES per partner.

export const BUCKET = "payment-proofs";
export const MAX_FILES = 5;
export { MAX_BYTES, sniffType, mimeOfName };

export const NAME_PATTERN = /^proof-\d+-[a-z0-9]{4}\.(jpg|png|webp|pdf)$/;

async function ensureBucket(db) {
  const { data } = await db.storage.getBucket(BUCKET);
  if (data) return;
  const { error } = await db.storage.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: MAX_BYTES,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
  });
  if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
}

// The partner's proofs, newest first: [{ name, createdAt }].
export async function getPaymentProofs(partnerId) {
  if (!/^[0-9a-f-]{36}$/i.test(String(partnerId))) return [];
  const { data, error } = await createAdminClient().storage.from(BUCKET).list(partnerId, { limit: 50, sortBy: { column: "name", order: "desc" } });
  if (error || !data) return []; // no bucket yet = nothing uploaded yet
  return data.filter((f) => NAME_PATTERN.test(f.name)).map((f) => ({ name: f.name, createdAt: f.created_at ?? f.updated_at ?? null }));
}

export async function savePaymentProof(partnerId, bytes, type) {
  const db = createAdminClient();
  await ensureBucket(db);
  if ((await getPaymentProofs(partnerId)).length >= MAX_FILES) {
    return { ok: false, error: `You can keep up to ${MAX_FILES} files. Please remove one first.` };
  }
  const name = `proof-${Date.now()}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}.${type.ext}`;
  const { error } = await db.storage.from(BUCKET).upload(`${partnerId}/${name}`, bytes, { contentType: type.mime, upsert: false });
  if (error) throw new Error(error.message);
  return { ok: true };
}

export async function deletePaymentProof(partnerId, name) {
  if (!NAME_PATTERN.test(String(name))) return false;
  const { error } = await createAdminClient().storage.from(BUCKET).remove([`${partnerId}/${name}`]);
  if (error) throw new Error(error.message);
  return true;
}

export async function readPaymentProof(partnerId, name) {
  if (!NAME_PATTERN.test(String(name))) return null;
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(`${partnerId}/${name}`);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

// The ids of every partner who has at least one proof uploaded. One listing of the bucket (a folder per partner),
// so the partners list does not need a request for each partner.
export async function getProofPartnerIds() {
  const files = createAdminClient().storage.from(BUCKET);
  const ids = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await files.list("", { limit: 1000, offset });
    if (error || !data) return ids; // no bucket yet = no proofs yet
    for (const f of data) if (/^[0-9a-f-]{36}$/i.test(f.name)) ids.push(f.name);
    if (data.length < 1000) break;
  }
  return ids;
}
