import { createAdminClient } from "@/lib/supabase/admin";

// SERVER ONLY. The photo / PDF of a partner's Aadhaar card.
// It is kept in a PRIVATE Supabase Storage bucket (no public address, no browser access): the only way to
// see a file is through /api/aadhaar-card/[id], which checks that the viewer is the admin or the partner themselves.
// One file per partner, at  <partner id>/card-<time>.<ext>.

export const BUCKET = "aadhaar-docs";
export const MAX_BYTES = 5 * 1024 * 1024;

// Real file type, read from the first bytes of the file (the type the browser sends can be faked).
export function sniffType(bytes) {
  const b = bytes;
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (b.length > 5 && b.toString("ascii", 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return null;
}

const MIME_BY_EXT = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
export const mimeOfName = (name) => MIME_BY_EXT[String(name).split(".").pop()] ?? null;

// Makes sure the private bucket exists (first upload creates it).
async function ensureBucket(db) {
  const { data } = await db.storage.getBucket(BUCKET);
  if (data) return;
  const { error } = await db.storage.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: MAX_BYTES,
    allowedMimeTypes: Object.values(MIME_BY_EXT),
  });
  if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
}

// The partner's saved card: { name, updatedAt } or null.
export async function getAadhaarDoc(partnerId) {
  if (!/^[0-9a-f-]{36}$/i.test(String(partnerId))) return null;
  const { data, error } = await createAdminClient().storage.from(BUCKET).list(partnerId, { limit: 20, sortBy: { column: "created_at", order: "desc" } });
  if (error || !data) return null; // no bucket yet = nothing uploaded yet
  const file = data.find((f) => f.name.startsWith("card-"));
  return file ? { name: file.name, updatedAt: file.created_at ?? file.updated_at ?? null } : null;
}

// Saves a new card and removes the older one(s).
export async function saveAadhaarDoc(partnerId, bytes, type) {
  const db = createAdminClient();
  await ensureBucket(db);
  const path = `${partnerId}/card-${Date.now()}.${type.ext}`;
  const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type.mime, upsert: false });
  if (error) throw new Error(error.message);
  await removeOld(db, partnerId, path.split("/")[1]);
}

export async function deleteAadhaarDoc(partnerId) {
  await removeOld(createAdminClient(), partnerId, "");
}

async function removeOld(db, partnerId, keepName) {
  const { data } = await db.storage.from(BUCKET).list(partnerId, { limit: 100 });
  const old = (data ?? []).filter((f) => f.name !== keepName).map((f) => `${partnerId}/${f.name}`);
  if (old.length) {
    const { error } = await db.storage.from(BUCKET).remove(old);
    if (error) console.error("aadhaar doc cleanup:", error.message);
  }
}

// The file itself, for the viewing route.
export async function readAadhaarDoc(partnerId) {
  const doc = await getAadhaarDoc(partnerId);
  if (!doc) return null;
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(`${partnerId}/${doc.name}`);
  if (error || !data) return null;
  return { bytes: Buffer.from(await data.arrayBuffer()), name: doc.name };
}
