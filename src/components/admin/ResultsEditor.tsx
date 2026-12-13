"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, ClipboardPaste, Eye, EyeOff, Loader2, ListOrdered, Save } from "lucide-react";
import { Button, Notice, textareaClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { RESULT_STATUSES } from "@/lib/validations/events";

export type ResultRow = {
  id: string; name: string; class: string | null; bib: string | null; origin: string; present: boolean;
  rank: number | null; time: string | null; status: string | null; points: Record<string, number>; cert: boolean;
};
type Edit = { rank: string; time: string; status: string; points: Record<string, string> };
type Res<T = object> = Promise<{ error?: string } & T>;

const TIME = /^\d{1,2}(:\d{2}){1,2}$/;
const secs = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

/** Isi hasil per kelas: waktu, status, peringkat (bisa otomatis dari waktu), poin per sistem; impor tempel dari Excel. */
export default function ResultsEditor({ rows, systems, classOrder, published, certMode, save, publish, unpublish, certHref }: {
  rows: ResultRow[];
  systems: { id: string; name: string }[];
  classOrder: string[];
  published: boolean;
  certMode: "none" | "attendees" | "winners" | "participants";
  save: (rows: { id: string; rank: number | null; time: string | null; status: string | null; points: Record<string, number | null> }[]) => Res<{ saved?: number }>;
  publish: () => Res<{ certs?: number }>;
  unpublish: () => Res;
  certHref: string;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "danger" | "info"; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [paste, setPaste] = useState<string | null>(null);
  const [edit, setEdit] = useState<Record<string, Edit>>(() => Object.fromEntries(rows.map((r) => [r.id, {
    rank: r.rank ? String(r.rank) : "", time: r.time ?? "", status: r.status ?? "",
    points: Object.fromEntries(systems.map((s) => [s.id, r.points[s.id] != null ? String(r.points[s.id]) : ""])),
  }])));
  const set = (id: string, patch: Partial<Edit>) => { setDirty(true); setEdit((e) => ({ ...e, [id]: { ...e[id], ...patch } })); };

  const groups = useMemo(() => {
    const m = new Map<string, ResultRow[]>();
    for (const r of rows) { const k = r.class ?? "–"; m.set(k, [...(m.get(k) ?? []), r]); }
    const ord = (c: string) => { const i = classOrder.indexOf(c); return i < 0 ? 999 : i; };
    return [...m.entries()].sort((a, b) => ord(a[0]) - ord(b[0]) || a[0].localeCompare(b[0]));
  }, [rows, classOrder]);

  /** Peringkat dari waktu tercepat per kelas; status selain OK tidak diberi peringkat; waktu sama = peringkat sama. */
  const autoRank = () => {
    setDirty(true);
    setEdit((e) => {
      const next = { ...e };
      for (const [, list] of groups) {
        const ok = list.filter((r) => TIME.test(next[r.id].time) && (!next[r.id].status || next[r.id].status === "ok"))
          .sort((a, b) => secs(next[a.id].time) - secs(next[b.id].time));
        for (const r of list) next[r.id] = { ...next[r.id], rank: "" };
        let prev = -1, rank = 0;
        ok.forEach((r, i) => { const s = secs(next[r.id].time); if (s !== prev) rank = i + 1; prev = s; next[r.id] = { ...next[r.id], rank: String(rank), status: next[r.id].status || "ok" }; });
      }
      return next;
    });
    setMsg({ tone: "info", text: "Peringkat dihitung dari waktu per kelas. Periksa lalu klik Simpan hasil." });
  };

  /** Tempel: Nama atau No dada | Waktu | Status | Peringkat | Poin sistem 1 | Poin sistem 2 … */
  const applyPaste = () => {
    if (!paste) return;
    const byBib = new Map(rows.filter((r) => r.bib).map((r) => [norm(r.bib!), r.id]));
    const byName = new Map(rows.map((r) => [norm(r.name), r.id]));
    let hit = 0; const miss: string[] = [];
    const next = { ...edit };
    for (const line of paste.split(/\r?\n/)) {
      const c = line.split(/\t|;/).map((x) => x.trim());
      if (!c[0] || /^(nama|no|bib)/i.test(c[0])) continue;
      const id = byBib.get(norm(c[0])) ?? byName.get(norm(c[0]));
      if (!id) { miss.push(c[0]); continue; }
      const st = (c[2] ?? "").toLowerCase();
      next[id] = {
        time: TIME.test(c[1] ?? "") ? c[1] : next[id].time,
        status: st in RESULT_STATUSES ? st : next[id].status,
        rank: /^\d+$/.test(c[3] ?? "") ? c[3] : next[id].rank,
        points: Object.fromEntries(systems.map((s, i) => [s.id, /^\d+$/.test(c[4 + i] ?? "") ? c[4 + i] : next[id].points[s.id]])),
      };
      hit++;
    }
    setEdit(next); setDirty(true); setPaste(null);
    setMsg({ tone: miss.length ? "danger" : "success", text: `${hit} baris cocok.${miss.length ? ` Tidak ditemukan: ${miss.slice(0, 8).join(", ")}${miss.length > 8 ? "…" : ""}` : ""} Klik Simpan hasil.` });
  };

  const doSave = () => {
    const bad = rows.find((r) => edit[r.id].time && !TIME.test(edit[r.id].time));
    if (bad) { setMsg({ tone: "danger", text: `Waktu ${bad.name} tidak valid (mm:ss atau j:mm:ss).` }); return; }
    start(async () => {
      const r = await save(rows.map((x) => {
        const e = edit[x.id];
        return { id: x.id, rank: e.rank ? Number(e.rank) : null, time: e.time || null, status: e.status || null,
          points: Object.fromEntries(systems.map((s) => [s.id, e.points[s.id] ? Number(e.points[s.id]) : null])) };
      }));
      if (r.error) { setMsg({ tone: "danger", text: r.error }); return; }
      setDirty(false);
      setMsg({ tone: "success", text: `${r.saved ?? 0} hasil tersimpan.${published ? " Hasil sudah terbit: perubahan langsung tampil dan poin atlet disesuaikan. Isi sertifikat baru diperbarui setelah Terbitkan ulang." : ""}` });
      setTimeout(() => router.refresh(), 0);
    });
  };

  const doPublish = async () => {
    if (dirty) { setMsg({ tone: "danger", text: "Simpan hasil terlebih dahulu." }); return; }
    const ok = await ask({
      title: published ? "Terbitkan ulang hasil?" : "Terbitkan hasil?",
      description: <>Hasil tampil di halaman event situs{systems.length ? <>, poin ditambahkan ke total atlet ({systems.map((s) => s.name).join(", ")})</> : null}{certMode !== "none" ? ", sertifikat dibuat untuk peserta yang berhak" : null}. {published && certMode !== "none" ? "Sertifikat yang isinya berubah mendapat kode baru; kode lamanya dicabut dan tetap tercatat di Daftar sertifikat. " : null}Klub peserta menerima notifikasi.</>,
      confirmLabel: "Terbitkan",
    });
    if (!ok) return;
    start(async () => {
      const r = await publish();
      if (r.error) { setMsg({ tone: "danger", text: r.error }); return; }
      setMsg({ tone: "success", text: `Hasil terbit.${certMode !== "none" ? ` ${r.certs ?? 0} sertifikat siap diunduh.` : ""}` });
      setTimeout(() => router.refresh(), 0);
    });
  };
  const doUnpublish = async () => {
    const ok = await ask({ title: "Tarik hasil dari situs?", description: systems.length ? "Poin dari event ini dikurangi lagi dari total atlet. Sertifikat tidak bisa diverifikasi sampai hasil diterbitkan ulang." : "Hasil disembunyikan dari situs; sertifikat tidak bisa diverifikasi sampai diterbitkan ulang.", confirmLabel: "Tarik hasil", tone: "warning" });
    if (!ok) return;
    start(async () => { const r = await unpublish(); if (r.error) setMsg({ tone: "danger", text: r.error }); else { setMsg({ tone: "info", text: "Hasil ditarik dari situs." }); setTimeout(() => router.refresh(), 0); } });
  };

  const cell = "h-8 rounded-md border border-slate-300 px-2 text-[12.5px] focus:border-foni-navy focus:outline-none";
  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
        <Button type="button" disabled={busy || !dirty} onClick={doSave}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan hasil</Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={autoRank}><ListOrdered className="h-4 w-4" /> Peringkat dari waktu</Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => setPaste(paste == null ? "" : null)}><ClipboardPaste className="h-4 w-4" /> Tempel dari Excel</Button>
        <span className="flex-1" />
        {published ? <Button type="button" variant="ghost" disabled={busy} onClick={doUnpublish}><EyeOff className="h-4 w-4" /> Tarik</Button> : null}
        <Button type="button" variant={published ? "secondary" : "primary"} disabled={busy} onClick={doPublish}><Eye className="h-4 w-4" /> {published ? "Terbitkan ulang" : "Terbitkan hasil"}</Button>
        {published && certMode !== "none" ? <a href={certHref} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-[13px] font-semibold text-foni-navy hover:bg-slate-50"><Award className="h-4 w-4" /> Semua sertifikat</a> : null}
        {dirty ? <span className="basis-full text-[12px] text-amber-700">Ada perubahan yang belum disimpan.</span> : null}
      </div>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {paste != null ? (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-[12.5px] text-slate-600">Salin kolom dari Excel / Google Sheets dengan urutan: <b>Nama atau No dada</b> · <b>Waktu</b> (mm:ss) · <b>Status</b> (ok/dnf/dsq/mp/dns) · <b>Peringkat</b>{systems.map((s) => <> · <b>Poin {s.name}</b></>)}. Kolom boleh kosong.</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} className={`${textareaClass} font-mono text-[12px]`} placeholder={"101\t45:12\tok\t1\n102\t47:03\tok\t2\nSari Dewi\t\tdnf"} />
          <Button type="button" size="sm" onClick={applyPaste} disabled={!paste.trim()}>Terapkan</Button>
        </div>
      ) : null}
      {groups.map(([cls, list]) => (
        <div key={cls} className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-[13px] font-bold text-foni-navy">{cls === "–" ? "Tanpa kelas" : `Kelas ${cls}`} <span className="font-normal text-slate-400">· {list.length} peserta</span></div>
          <table className="w-full min-w-[720px] text-[13px]">
            <thead className="text-left text-[10.5px] uppercase tracking-wider text-slate-400">
              <tr><th className="w-10 px-3 py-1.5 text-right">No</th><th className="px-3 py-1.5">No dada</th><th className="px-3 py-1.5">Nama</th><th className="px-3 py-1.5">Waktu</th><th className="px-3 py-1.5">Status</th><th className="px-3 py-1.5">Peringkat</th>
                {systems.map((s) => <th key={s.id} className="px-3 py-1.5">Poin {s.name}</th>)}</tr>
            </thead>
            <tbody>
              {[...list].sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.name.localeCompare(b.name, "id")).map((r, i) => {
                const e = edit[r.id];
                return (
                  <tr key={r.id} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-400">{i + 1}</td>
                    <td className="px-3 py-1.5 tabular-nums text-slate-500">{r.bib ?? "–"}</td>
                    <td className="px-3 py-1.5">
                      <div className="font-medium text-slate-900">{r.name}{r.cert && published ? <Award className="ml-1 inline h-3.5 w-3.5 text-amber-600" aria-label="Dapat sertifikat" /> : null}</div>
                      <div className="text-[11.5px] text-slate-400">{r.origin}{r.present ? "" : " · belum registrasi ulang"}</div>
                    </td>
                    <td className="px-3 py-1.5"><input value={e.time} onChange={(ev) => set(r.id, { time: ev.target.value.trim() })} placeholder="mm:ss" className={`${cell} w-24 tabular-nums ${e.time && !TIME.test(e.time) ? "border-red-400" : ""}`} aria-label={`Waktu ${r.name}`} /></td>
                    <td className="px-3 py-1.5">
                      <select value={e.status} onChange={(ev) => set(r.id, { status: ev.target.value })} className={`${cell} w-28`} aria-label={`Status ${r.name}`}>
                        <option value="">–</option>{Object.entries(RESULT_STATUSES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-1.5"><input value={e.rank} onChange={(ev) => set(r.id, { rank: ev.target.value.replace(/\D/g, "") })} inputMode="numeric" className={`${cell} w-16 tabular-nums`} aria-label={`Peringkat ${r.name}`} /></td>
                    {systems.map((s) => (
                      <td key={s.id} className="px-3 py-1.5"><input value={e.points[s.id] ?? ""} onChange={(ev) => set(r.id, { points: { ...e.points, [s.id]: ev.target.value.replace(/\D/g, "") } })} inputMode="numeric" className={`${cell} w-20 tabular-nums`} aria-label={`Poin ${s.name} ${r.name}`} /></td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
