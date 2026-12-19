"use client";

import { useState } from "react";
import { Download, Loader2, Receipt } from "lucide-react";
import { downloadReceipt } from "@/lib/receiptPdf";

const day = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

// The receipts of one partner, each with a PDF download. Used on the admin partner page and the partner's own profile.
// `receipts` already carries everything the PDF prints (see lib/receipts.js).
export default function ReceiptList({ receipts, empty = "No payment received yet." }) {
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);

  if (!receipts.length) return <p className="mt-4 rounded-2xl bg-[#fbf7f0] px-4 py-5 text-center text-sm text-ink/55 ring-1 ring-black/5">{empty}</p>;

  const get = async (r) => {
    if (busy) return;
    setBusy(r.id);
    setFailed(false);
    try {
      await downloadReceipt(r);
    } catch (e) {
      console.error("receipt:", e);
      setFailed(true);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <ul className="mt-4 space-y-2.5">
        {receipts.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/10">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-copper/10 text-copper">
              <Receipt className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className={`block text-[15px] tabular-nums ${r.voided ? "text-ink/40 line-through" : "text-ink"}`}>₹{r.amount.toLocaleString("en-IN")}</b>
              <span className="mt-0.5 block text-xs text-ink/55">
                {r.no} · {day(r.receivedAt)}
                {r.voided && <b className="ml-1.5 text-rose-700">Cancelled</b>}
              </span>
              <span className="mt-0.5 block [overflow-wrap:anywhere] text-xs text-ink/55">
                {r.for}
                {r.note ? ` · ${r.note}` : ""}
              </span>
            </span>
            <button
              type="button"
              onClick={() => get(r)}
              disabled={!!busy}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-sm font-semibold text-ink/75 transition hover:border-copper hover:text-copper disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              PDF
            </button>
          </li>
        ))}
      </ul>
      {failed && <p className="mt-2 text-xs font-semibold text-rose-700">Could not make the receipt. Please try again.</p>}
    </>
  );
}
