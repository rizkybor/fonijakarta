"use client";

import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import ActionButton from "@/components/admin/ActionButton";
import { checkboxClass } from "@/components/admin/ui";

/** Daftar pengajuan menunggu dengan centang untuk setujui / tolak sekaligus. */
export default function PendingRequestList({ items, review }: {
  items: { id: string; card: ReactNode; label: string }[];
  review: (ids: string[], approve: boolean, note?: string) => Promise<{ error?: string }>;
}) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const ids = items.map((i) => i.id).filter((id) => sel.has(id)); // abaikan yang sudah hilang dari daftar
  const all = items.length > 0 && ids.length === items.length;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="mb-8">
      <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 backdrop-blur">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
          <input type="checkbox" className={checkboxClass} checked={all} onChange={() => setSel(all ? new Set() : new Set(items.map((i) => i.id)))} />
          {ids.length ? `${ids.length} dipilih` : "Pilih semua"}
        </label>
        {ids.length ? (
          <div className="ml-auto flex items-center gap-1">
            <ActionButton action={async (note) => { const r = await review(ids, false, note); if (!r.error) setSel(new Set()); return r; }} title={`Tolak ${ids.length} pengajuan?`} confirm="Alasan dikirim ke akun klub sebagai notifikasi." prompt="Alasan penolakan (opsional)" confirmLabel="Tolak" variant="danger"><X className="h-3.5 w-3.5" /> Tolak ({ids.length})</ActionButton>
            <ActionButton action={async () => { const r = await review(ids, true); if (!r.error) setSel(new Set()); return r; }} title={`Setujui ${ids.length} pengajuan?`} confirm="Semua perubahan terpilih langsung diterapkan ke data atlet atau klub. Pastikan sudah diperiksa satu per satu." confirmLabel="Ya, setujui" variant="primary"><Check className="h-3.5 w-3.5" /> Setujui ({ids.length})</ActionButton>
          </div>
        ) : <span className="ml-auto text-[12px] text-slate-400">Centang beberapa pengajuan untuk menyetujui/menolak sekaligus.</span>}
      </div>
      <div className="space-y-3">
        {items.map((it) => (
          <div key={it.id} className="flex items-start gap-3">
            <input type="checkbox" aria-label={`Pilih ${it.label}`} className={`${checkboxClass} mt-6 shrink-0`} checked={sel.has(it.id)} onChange={() => toggle(it.id)} />
            <div className={`min-w-0 flex-1 rounded-lg ${sel.has(it.id) ? "ring-2 ring-foni-navy/30" : ""}`}>{it.card}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
