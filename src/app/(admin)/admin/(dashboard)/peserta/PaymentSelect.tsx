"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAYMENT_STATUSES, type PaymentStatus } from "@/lib/validations/events";

const TONE: Record<PaymentStatus, string> = {
  unpaid: "border-red-200 bg-red-50 text-red-700",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-800",
  waived: "border-slate-200 bg-slate-50 text-slate-600",
};

/** Ubah status bayar langsung dari tabel (event berbayar). */
export default function PaymentSelect({ value, action }: { value: PaymentStatus; action: (s: PaymentStatus) => Promise<{ error?: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cur, setCur] = useState(value);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label="Status bayar"
        value={cur}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as PaymentStatus, prev = cur;
          setCur(next); setError(null);
          start(async () => {
            const r = await action(next);
            if (r.error) { setCur(prev); setError(r.error); } else router.refresh();
          });
        }}
        className={cn("h-7 rounded-md border px-1.5 text-[12px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-foni-orange/50", TONE[cur])}
      >
        {(Object.keys(PAYMENT_STATUSES) as PaymentStatus[]).map((s) => <option key={s} value={s}>{PAYMENT_STATUSES[s].label}</option>)}
      </select>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" /> : null}
      {error ? <span className="text-[11px] text-red-600" title={error}>Gagal</span> : null}
    </span>
  );
}
