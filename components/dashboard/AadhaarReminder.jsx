import { IdCard, ArrowRight } from "lucide-react";
import { getAadhaarDoc } from "@/lib/aadhaarDoc";

// A reminder at the top of every dashboard page until the partner has uploaded their Aadhaar card.
// It disappears by itself once the card is uploaded.
export default async function AadhaarReminder({ userId }) {
  const doc = await getAadhaarDoc(userId);
  if (doc) return null;
  return (
    <a
      href="/dashboard/profile#aadhaar-card"
      className="mb-6 flex items-center gap-3.5 rounded-2xl bg-amber-50 px-4 py-3.5 ring-1 ring-amber-300/60 transition hover:bg-amber-100/70 sm:px-5"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-200/80 text-amber-800">
        <IdCard className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block text-sm text-amber-950">Upload your Aadhaar card</b>
        <span className="block text-xs text-amber-900/75">We need a copy of your Aadhaar card for your records. It takes a minute and only our team can see it.</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-amber-900">
        Upload <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  );
}
