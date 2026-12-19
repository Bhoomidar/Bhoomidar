"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Trash2, Upload } from "lucide-react";

const MAX = 5 * 1024 * 1024;
const btn =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-sm font-semibold text-ink/75 transition hover:border-copper hover:text-copper disabled:cursor-not-allowed disabled:opacity-50";

// The partner's own Aadhaar card: upload, replace, view or remove. The file is private (see lib/aadhaarDoc.js).
export default function AadhaarCardUpload({ userId, uploaded, updatedOn }) {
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
      const res = await fetch("/api/profile/aadhaar-card", { method: "POST", body });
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

  const remove = async () => {
    setError("");
    setBusy("rm");
    try {
      const res = await fetch("/api/profile/aadhaar-card", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove the file.");
      router.refresh();
    } catch (e) {
      setError(e.message || "Could not remove the file.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {uploaded && (
          <a href={`/api/aadhaar-card/${userId}`} target="_blank" rel="noopener noreferrer" className={btn}>
            <ExternalLink className="h-4 w-4" />
            View
          </a>
        )}
        <button type="button" onClick={() => input.current?.click()} disabled={!!busy} className={btn}>
          {busy === "up" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploaded ? "Replace" : "Upload"}
        </button>
        {uploaded && (
          <button type="button" onClick={remove} disabled={!!busy} className={`${btn} hover:!border-rose-300 hover:!text-rose-700`} aria-label="Remove Aadhaar card">
            {busy === "rm" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && send(e.target.files[0])}
        />
      </div>
      <p className="text-xs text-ink/50">
        {uploaded ? `Uploaded${updatedOn ? ` on ${updatedOn}` : ""}. ` : ""}JPG, PNG, WebP or PDF, up to 5 MB. Only you and our team can see it.
      </p>
      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
