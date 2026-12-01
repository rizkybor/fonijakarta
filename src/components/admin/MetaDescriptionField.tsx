"use client";

import { useState } from "react";
import { textareaClass } from "@/components/admin/ui";

const IDEAL_MIN = 120, IDEAL_MAX = 160, HARD_MAX = 300;

/** Meta description dengan penghitung karakter dan pratinjau hasil pencarian. */
export default function MetaDescriptionField({ defaultValue, title, slug }: { defaultValue?: string | null; title: string; slug: string }) {
  const [v, setV] = useState(defaultValue ?? "");
  const n = v.trim().length;
  const tone = n === 0 ? "text-slate-400" : n < IDEAL_MIN ? "text-amber-600" : n <= IDEAL_MAX ? "text-emerald-600" : "text-red-600";
  const note = n === 0 ? "Kosong: ringkasan berita dipakai." : n < IDEAL_MIN ? "Agak pendek; idealnya 120–160 karakter." : n <= IDEAL_MAX ? "Panjang ideal." : "Terlalu panjang; mesin pencari akan memotongnya.";
  const shown = n > IDEAL_MAX ? `${v.trim().slice(0, IDEAL_MAX - 1)}…` : v.trim();
  return (
    <div className="space-y-2">
      <textarea id="meta_description" name="meta_description" rows={3} maxLength={HARD_MAX} className={textareaClass} value={v} onChange={(e) => setV(e.target.value)}
        placeholder="Ringkasan singkat untuk Google dan pratinjau WhatsApp, mis. FONI DKI Jakarta menggelar Musyawarah Cabang 2026 untuk memperkuat struktur organisasi orienteering di lima wilayah." />
      <p className={`text-[12px] ${tone}`}>{n}/{IDEAL_MAX} karakter · {note}</p>
      {n ? (
        <div className="rounded-md border border-slate-200 bg-white p-3">
          <p className="text-[11px] text-slate-500">Pratinjau hasil pencarian</p>
          <p className="mt-1 truncate text-[12px] text-emerald-700">fonijakarta.web.id › berita › {slug || "…"}</p>
          <p className="truncate text-[15px] text-[#1a0dab]">{title || "Judul berita"} | FONI Pengprov DKI Jakarta</p>
          <p className="text-[12.5px] leading-snug text-slate-600">{shown}</p>
        </div>
      ) : null}
    </div>
  );
}
