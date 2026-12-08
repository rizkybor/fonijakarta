"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PARTICIPANT_STATUSES, type ParticipantStatus } from "@/lib/participants";

const TONE: Record<ParticipantStatus, string> = {
  registered: "border-sky-200 bg-sky-50 text-sky-800",
  checked_in: "border-emerald-200 bg-emerald-50 text-emerald-800",
  no_show: "border-amber-200 bg-amber-50 text-amber-800",
  cancelled: "border-slate-200 bg-slate-50 text-slate-500",
};

/** Ubah status peserta langsung dari tabel. */
export default function StatusSelect({ value, action }: { value: ParticipantStatus; action: (s: ParticipantStatus) => Promise<{ error?: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cur, setCur] = useState(value);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label="Status peserta"
        value={cur}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as ParticipantStatus, prev = cur;
          setCur(next); setError(null);
          start(async () => {
            const r = await action(next);
            if (r.error) { setCur(prev); setError(r.error); } else router.refresh();
          });
        }}
        className={cn("h-7 rounded-md border px-1.5 text-[12px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-foni-orange/50", TONE[cur])}
      >
        {(Object.keys(PARTICIPANT_STATUSES) as ParticipantStatus[]).map((s) => <option key={s} value={s}>{PARTICIPANT_STATUSES[s].label}</option>)}
      </select>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" /> : null}
      {error ? <span className="text-[11px] text-red-600" title={error}>Gagal</span> : null}
    </span>
  );
}
