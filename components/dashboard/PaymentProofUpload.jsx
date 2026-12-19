"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, Loader2, Trash2, Upload } from "lucide-react";

const MAX = 5 * 1024 * 1024;
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");

// The partner adds proof of the payment they made (a screenshot, a bank slip). The admin sees it on the partner's page.
// `dark` = shown on the copper payment card.
export default function PaymentProofUpload({ userId, proofs, dark = false }) {
  const router = useRouter();
  const input = useRef(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const send = async (file) => {
    setError("");
    if (file.size > MAX) return setError("The file must be under 5 MB.");
    setBusy("up");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/profile/payment-proof", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Upload failed.");
      router.refresh();
    } catch (e) {
      setError(e.message || "Upload failed.");
    } finally {
      setBusy("");
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (name) => {
    setError("");
    setBusy(name);
    try {
      const res = await fetch(`/api/profile/payment-proof?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove the file.");
      router.refresh();
    } catch (e) {
      setError(e.message || "Could not remove the file.");
    } finally {
      setBusy("");
    }
  };

  const text = dark ? "text-white" : "text-ink";
  const sub = dark ? "text-white/80" : "text-ink/55";
  return (
    <div>
      {proofs.length > 0 && (
        <ul className="mb-3 space-y-2">
          {proofs.map((f) => (
            <li key={f.name} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm ring-1 ${dark ? "bg-white/15 ring-white/25" : "bg-white ring-black/10"}`}>
              <FileText className={`h-4 w-4 shrink-0 ${dark ? "text-white" : "text-copper"}`} />
              <a href={`/api/payment-proof/${userId}/${f.name}`} target="_blank" rel="noopener noreferrer" className={`min-w-0 flex-1 truncate font-semibold hover:underline ${text}`}>
                Payment proof{f.createdAt ? ` · ${day(f.createdAt)}` : ""}
                <ExternalLink className="ml-1.5 inline h-3.5 w-3.5" />
              </a>
              <button type="button" onClick={() => remove(f.name)} disabled={!!busy} aria-label="Remove file" className={`cursor-pointer disabled:opacity-50 ${sub} hover:text-rose-500`}>
                {busy === f.name ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={!!busy}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          dark ? "bg-white/20 text-white ring-1 ring-white/40 hover:bg-white/30" : "border border-black/10 bg-white text-ink/75 hover:border-copper hover:text-copper"
        }`}
      >
        {busy === "up" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        Upload payment screenshot / receipt
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
      <p className={`mt-2 text-xs ${sub}`}>JPG, PNG, WebP or PDF, up to 5 MB, up to 5 files. Only you and our team can see it.</p>
      {error && (
        <p role="alert" className={`mt-1.5 text-xs font-semibold ${dark ? "text-amber-200" : "text-rose-700"}`}>
          {error}
        </p>
      )}
    </div>
  );
}
