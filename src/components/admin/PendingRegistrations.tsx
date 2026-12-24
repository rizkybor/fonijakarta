"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, Loader2, X } from "lucide-react";
import { Button, Notice } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";

export type PendingRow = {
  id: string; name: string; gender: "L" | "P"; birth_year: number | null; class: string | null;
  origin: string; sub: string; contact: string; source: "klub" | "publik" | "fidi" | "lain";
  hasProof: boolean; created_at: string; status: "pending" | "rejected"; review_note: string | null;
};

const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Pendaftaran dari klub & formulir publik yang menunggu konfirmasi panitia (terima/tolak masal). */
export default function PendingRegistrations({ eventId, rows, review }: {
  eventId: string;
  rows: PendingRow[];
  review: (ids: string[], accept: boolean, note: string) => Promise<{ error?: string; done?: number; mailed?: number; mailFailed?: number }>;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const pending = rows.filter((r) => r.status === "pending"), rejected = rows.filter((r) => r.status === "rejected");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const chosen = pending.filter((r) => sel.has(r.id)).map((r) => r.id);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const run = async (accept: boolean) => {
    if (!chosen.length) return;
    const res = await ask(accept
      ? { title: `Terima ${chosen.length} pendaftar?`, description: "Peserta masuk daftar peserta. Klub menerima notifikasi; pendaftar umum yang mengisi email menerima tiket.", confirmLabel: "Terima" }
      : { title: `Tolak ${chosen.length} pendaftar?`, description: "Alasan dikirim ke klub (notifikasi) dan ke email pendaftar umum.", confirmLabel: "Tolak", tone: "warning",
          input: { label: "Alasan penolakan", placeholder: "Mis. kuota kelas M14 penuh", multiline: true, required: true } });
    if (!res) return;
    const note = typeof res === "string" ? res : "";
    setMsg(null);
    start(async () => {
      const r = await review(chosen, accept, note);
      if (r.error) { setMsg({ tone: "danger", text: r.error }); return; }
      setSel(new Set());
      setMsg({ tone: "success", text: `${r.done ?? 0} pendaftar ${accept ? "diterima" : "ditolak"}.${r.mailed ? ` ${r.mailed} email terkirim.` : ""}${r.mailFailed ? ` ${r.mailFailed} email gagal dikirim.` : ""}` });
      setTimeout(() => router.refresh(), 0);
    });
  };

  const Row = ({ r, pick }: { r: PendingRow; pick: boolean }) => (
    <li className="flex items-start gap-3 px-4 py-2.5">
      {pick ? <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Pilih ${r.name}`} className="mt-1 h-4 w-4 accent-foni-navy" /> : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 text-[13.5px]">
          <span className="font-semibold text-slate-900">{r.name}</span>
          <span className="text-slate-400">{r.gender === "P" ? "Putri" : "Putra"}{r.birth_year ? ` · ${r.birth_year}` : ""}{r.class ? ` · ${r.class}` : ""}</span>
          <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${r.source === "publik" ? "bg-violet-50 text-violet-700" : r.source === "fidi" ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"}`}>{r.source === "publik" ? "Formulir publik" : r.source === "fidi" ? "Jalur FiDi" : r.source === "klub" ? "Didaftarkan klub" : "Manual"}</span>
        </div>
        <div className="text-[12px] text-slate-500">{r.origin}{r.sub ? ` · ${r.sub}` : ""}{r.contact ? ` · ${r.contact}` : ""} · {when(r.created_at)}</div>
        {r.review_note ? <div className="mt-0.5 text-[12px] italic text-red-700">Ditolak: {r.review_note}</div> : null}
      </div>
      {r.hasProof ? (
        <a href={`/admin/peserta/${eventId}/bukti/${r.id}`} target="_blank" rel="noopener" className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100">
          <FileText className="h-3.5 w-3.5" /> Bukti bayar
        </a>
      ) : null}
    </li>
  );

  return (
    <div id="konfirmasi" className="mb-4 scroll-mt-20 rounded-lg border border-foni-orange/40 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-foni-orange/[0.06] px-4 py-3">
        <div>
          <h2 className="text-[14px] font-bold text-foni-navy">Menunggu konfirmasi ({pending.length})</h2>
          <p className="text-[12.5px] text-slate-600">Pendaftaran dari klub dan formulir publik. Periksa data dan bukti bayar, lalu terima atau tolak.</p>
        </div>
        {pending.length ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-600">
              <input type="checkbox" className="h-4 w-4 accent-foni-navy" checked={chosen.length === pending.length && pending.length > 0}
                onChange={(e) => setSel(e.target.checked ? new Set(pending.map((r) => r.id)) : new Set())} /> Pilih semua
            </label>
            <Button type="button" size="sm" disabled={busy || !chosen.length} onClick={() => run(true)}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Terima{chosen.length ? ` (${chosen.length})` : ""}</Button>
            <Button type="button" size="sm" variant="secondary" disabled={busy || !chosen.length} onClick={() => run(false)}><X className="h-3.5 w-3.5" /> Tolak</Button>
          </div>
        ) : null}
      </div>
      {msg ? <div className="px-4 pt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
      {pending.length ? <ul className="divide-y divide-slate-100">{pending.map((r) => <Row key={r.id} r={r} pick />)}</ul>
        : <p className="px-4 py-3 text-[13px] text-slate-500">Tidak ada pendaftaran yang menunggu.</p>}
      {rejected.length ? (
        <details className="border-t border-slate-100">
          <summary className="cursor-pointer px-4 py-2 text-[12.5px] font-medium text-slate-500">Ditolak ({rejected.length})</summary>
          <ul className="divide-y divide-slate-100">{rejected.map((r) => <Row key={r.id} r={r} pick={false} />)}</ul>
        </details>
      ) : null}
    </div>
  );
}
