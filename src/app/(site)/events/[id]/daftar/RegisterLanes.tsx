"use client";

import { useState, type ReactNode } from "react";

/** Pilihan jalur pendaftaran: FiDi (atlet terdaftar FONI DKI) atau Non FiDi (formulir lengkap). */
export default function RegisterLanes({ fidi, nonFidi }: { fidi: ReactNode; nonFidi: ReactNode }) {
  const [lane, setLane] = useState<"fidi" | "non">("fidi");
  const tab = (on: boolean) =>
    `flex-1 rounded-xl border px-4 py-3 text-left transition-colors ${on ? "border-foni-navy bg-foni-navy/5 ring-1 ring-foni-navy" : "border-slate-200 bg-white hover:border-slate-300"}`;
  return (
    <div>
      <div role="tablist" className="mb-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" role="tab" aria-selected={lane === "fidi"} onClick={() => setLane("fidi")} className={tab(lane === "fidi")}>
          <span className="block text-sm font-bold text-slate-900">Punya FiDi</span>
          <span className="block text-xs text-slate-500">Cukup nomor FiDi &amp; tanggal lahir</span>
        </button>
        <button type="button" role="tab" aria-selected={lane === "non"} onClick={() => setLane("non")} className={tab(lane === "non")}>
          <span className="block text-sm font-bold text-slate-900">Non FiDi</span>
          <span className="block text-xs text-slate-500">Belum punya FiDi atau dari luar DKI</span>
        </button>
      </div>
      <div hidden={lane !== "fidi"}>{fidi}</div>
      <div hidden={lane !== "non"}>{nonFidi}</div>
    </div>
  );
}
