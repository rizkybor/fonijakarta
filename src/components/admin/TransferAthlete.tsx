"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Loader2, X } from "lucide-react";
import { Button, Notice, selectClass, textareaClass } from "@/components/admin/ui";

export type TransferKlub = { id: string; name: string; region: string };

/** Tombol + dialog "Pindahkan klub" (Pengurus Provinsi & Pengurus Cabang sesuai wilayah). */
export default function TransferAthlete({ athleteName, currentKlubId, currentKlubName, klubs, action }: {
  athleteName: string; currentKlubId: string; currentKlubName: string; klubs: TransferKlub[];
  action: (toKlubId: string, note: string) => Promise<{ error?: string; ok?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const first = useRef<HTMLSelectElement>(null);
  const options = useMemo(() => {
    const byRegion = new Map<string, TransferKlub[]>();
    for (const k of klubs) if (k.id !== currentKlubId) byRegion.set(k.region, [...(byRegion.get(k.region) ?? []), k]);
    return [...byRegion.entries()].sort(([a], [b]) => a.localeCompare(b, "id"));
  }, [klubs, currentKlubId]);
  const target = klubs.find((k) => k.id === to);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !pending) setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, pending]);

  const submit = () => start(async () => {
    setErr(null);
    const r = await action(to, note);
    if (r.error) { setErr(r.error); return; }
    setOpen(false); setTo(""); setNote("");
    router.refresh();
  });

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => { setErr(null); setOpen(true); }}><ArrowRightLeft className="h-4 w-4" /> Pindahkan klub</Button>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center" role="presentation">
          <div className="absolute inset-0 bg-foni-navy/40 backdrop-blur-[2px]" onClick={() => !pending && setOpen(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby="tr-title" className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl animate-[dialog-in_.18s_ease-out]">
            <button type="button" onClick={() => setOpen(false)} disabled={pending} aria-label="Tutup" className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-4 w-4" /></button>
            <h2 id="tr-title" className="text-[16px] font-bold text-foni-navy">Pindahkan {athleteName}</h2>
            <p className="mt-1 text-[13px] text-slate-500">Dari <b className="text-slate-700">{currentKlubName}</b>. Nomor FiDi, riwayat event, dan delegasi tetap melekat pada atlet.</p>

            <label className="mt-4 block text-[13px] font-semibold text-slate-700" htmlFor="tr-klub">Klub tujuan</label>
            <select ref={first} id="tr-klub" className={`${selectClass} mt-1.5`} value={to} onChange={(e) => setTo(e.target.value)} disabled={pending}>
              <option value="">Pilih klub…</option>
              {options.map(([region, list]) => (
                <optgroup key={region} label={region}>
                  {list.sort((a, b) => a.name.localeCompare(b.name, "id")).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </optgroup>
              ))}
            </select>
            {options.length === 0 ? <p className="mt-1 text-[12px] text-slate-500">Tidak ada klub lain yang bisa dipilih.</p> : null}

            <label className="mt-3 block text-[13px] font-semibold text-slate-700" htmlFor="tr-note">Catatan <span className="font-normal text-slate-400">(opsional)</span></label>
            <textarea id="tr-note" className={`${textareaClass} mt-1.5 min-h-20`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} disabled={pending}
              placeholder="Mis. permohonan pindah dari atlet, surat keterangan klub asal" />

            {err ? <div className="mt-3"><Notice tone="danger">{err}</Notice></div> : null}

            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
              <Button type="button" onClick={submit} disabled={!to || pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />} {target ? `Pindahkan ke ${target.name}` : "Pindahkan"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
