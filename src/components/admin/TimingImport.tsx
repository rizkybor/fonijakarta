"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, CircleX, FileUp, Loader2, Save, X } from "lucide-react";
import { Button, Notice, Panel, PanelHeader, selectClass } from "@/components/admin/ui";
import { RESULT_STATUSES } from "@/lib/validations/events";
import type { TimingCommit, TimingPreview, TimingSource } from "@/app/(admin)/admin/(dashboard)/peserta/resultActions";

type CommitResult = { error?: string; saved?: number; created?: number; present?: number; dns?: number; classFixed?: number; skipped?: string[] };

const SOURCES: { value: TimingSource; label: string; accept: string; hint: string }[] = [
  { value: "sitiming", label: "SPORTident (SiTiming)", accept: ".html,.htm,text/html", hint: "Berkas Results HTML dari SiTiming (mis. index.html)." },
];

const KIND = {
  match: { label: "Cocok", icon: CheckCircle2, cls: "text-emerald-600" },
  check: { label: "Perlu dicek", icon: AlertTriangle, cls: "text-amber-600" },
  none: { label: "Belum terdaftar (ditambahkan sebagai peserta)", icon: CircleX, cls: "text-sky-600" },
} as const;

/** Unggah hasil dari software timing → pratinjau pencocokan → simpan ke hasil peserta. */
export default function TimingImport({ eventDate, preview, commit }: {
  eventDate: string | null;
  preview: (source: TimingSource, html: string) => Promise<TimingPreview>;
  commit: (source: TimingSource, html: string, opts: TimingCommit) => Promise<CommitResult>;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<TimingSource>("sitiming");
  const [busy, start] = useTransition();
  const [file, setFile] = useState<{ name: string; html: string } | null>(null);
  const [data, setData] = useState<TimingPreview | null>(null);
  const [pick, setPick] = useState<Set<number>>(new Set());
  const [markPresent, setMarkPresent] = useState(true);
  const [markDns, setMarkDns] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "danger" | "warning"; text: string } | null>(null);
  const src = SOURCES.find((s) => s.value === source)!;

  const reset = () => { setFile(null); setData(null); setPick(new Set()); if (fileRef.current) fileRef.current.value = ""; };

  const onFile = (f: File | undefined) => {
    setMsg(null);
    if (!f) return;
    if (f.size > 1_500_000) { setMsg({ tone: "danger", text: "Berkas terlalu besar (maks 1,5 MB)." }); return; }
    start(async () => {
      const html = await f.text();
      const res = await preview(source, html);
      if (res.error || !res.rows) { setMsg({ tone: "danger", text: res.error ?? "Berkas tidak bisa dibaca." }); reset(); return; }
      setFile({ name: f.name, html });
      setData(res);
      // Bawaan: yang cocok penuh & yang belum terdaftar (ditambahkan sebagai peserta Hadir) dicentang;
      // "perlu dicek" (nama / No. dada berbeda) menunggu keputusan panitia.
      setPick(new Set(res.rows.filter((r) => r.kind === "match" || r.kind === "none").map((r) => r.idx)));
    });
  };

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const count = useMemo(() => ({
    match: rows.filter((r) => r.kind === "match").length,
    check: rows.filter((r) => r.kind === "check").length,
    none: rows.filter((r) => r.kind === "none").length,
  }), [rows]);
  const chosen = rows.filter((r) => pick.has(r.idx));
  const toggle = (idx: number) => setPick((s) => { const n = new Set(s); if (n.has(idx)) n.delete(idx); else n.add(idx); return n; });
  const toggleKind = (kind: keyof typeof KIND, on: boolean) => setPick((s) => { const n = new Set(s); for (const r of rows) if (r.kind === kind) { if (on) n.add(r.idx); else n.delete(r.idx); } return n; });

  const doSave = () => {
    if (!file || !data) return;
    const opts: TimingCommit = {
      apply: chosen.filter((r) => r.kind !== "none" && r.pid).map((r) => ({ idx: r.idx, pid: r.pid! })),
      create: chosen.filter((r) => r.kind === "none").map((r) => r.idx),
      markPresent, markDns,
    };
    start(async () => {
      const res = await commit(source, file.html, opts);
      if (res.error) { setMsg({ tone: "danger", text: res.error }); return; }
      const parts = [`${res.saved ?? 0} hasil tersimpan`];
      if (res.created) parts.push(`${res.created} peserta baru ditambahkan`);
      if (res.present) parts.push(`${res.present} ditandai Hadir`);
      if (res.dns) parts.push(`${res.dns} ditandai DNS`);
      if (res.classFixed) parts.push(`${res.classFixed} kelas peserta diisi/disesuaikan dari timing`);
      setMsg({ tone: res.skipped?.length ? "warning" : "success", text: `${parts.join(" · ")}.${res.skipped?.length ? ` Dilewati: ${res.skipped.join("; ")}.` : ""} Periksa tabel di bawah, lalu Terbitkan hasil.` });
      reset();
      router.refresh();
    });
  };

  const dateMismatch = data?.meta?.eventDate && eventDate && data.meta.eventDate !== eventDate;

  return (
    <Panel className="mb-4">
      <PanelHeader title="Unggah hasil dari timing"
        description="Hasil dari software timing dicocokkan otomatis dengan peserta (nama, No. dada, kelas). Periksa pratinjau sebelum menyimpan." />
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <label htmlFor="timing-source" className="mb-1 block text-[12.5px] font-medium text-slate-700">Sumber timing</label>
            <select id="timing-source" value={source} onChange={(e) => { setSource(e.target.value as TimingSource); reset(); }} className={selectClass} disabled={busy}>
              {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <input ref={fileRef} type="file" accept={src.accept} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button type="button" variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy && !data ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} Pilih berkas hasil
          </Button>
          <p className="basis-full text-[11.5px] text-slate-500">{src.hint}</p>
        </div>

        {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}

        {data?.rows && file ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">
              <div>
                <b className="text-slate-800">{file.name}</b>
                {data.meta?.eventName ? <> · {data.meta.eventName}</> : null}
                {data.meta?.eventDate ? <> · {data.meta.eventDate}</> : null}
                {" · "}{rows.length} baris, kelas {data.meta?.classes.join(", ")}
              </div>
              <button type="button" onClick={reset} disabled={busy} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800"><X className="h-3.5 w-3.5" /> Batal</button>
            </div>
            {data.meta && !data.meta.final ? <Notice tone="warning">Status hasil di berkas ini <b>belum Final</b>. Pastikan operator timing sudah menetapkan hasil akhir.</Notice> : null}
            {dateMismatch ? <Notice tone="warning">Tanggal di berkas ({data.meta!.eventDate}) berbeda dengan tanggal event ({eventDate}). Pastikan berkasnya untuk event ini.</Notice> : null}

            <div className="flex flex-wrap gap-2 text-[12.5px]">
              {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => {
                const K = KIND[k], n = count[k];
                if (!n) return null;
                const all = rows.filter((r) => r.kind === k).every((r) => pick.has(r.idx));
                return (
                  <label key={k} className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
                    <input type="checkbox" className="h-4 w-4 accent-foni-navy" checked={all} onChange={(e) => toggleKind(k, e.target.checked)} />
                    <K.icon className={`h-4 w-4 ${K.cls}`} /> {K.label} <b className="tabular-nums">{n}</b>
                  </label>
                );
              })}
            </div>

            <div className="max-h-[28rem] overflow-auto rounded-md border border-slate-200">
              <table className="w-full min-w-[760px] text-[12.5px]">
                <thead className="sticky top-0 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="w-8 px-2 py-2" />
                    <th className="px-2 py-2">Kelas</th><th className="px-2 py-2 text-center">Pos</th><th className="px-2 py-2">No. dada</th>
                    <th className="px-2 py-2">Nama di berkas</th><th className="px-2 py-2">Waktu / status</th><th className="px-2 py-2">Peserta di sistem</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const K = KIND[r.kind];
                    return (
                      <tr key={r.idx} className={`border-t border-slate-100 ${pick.has(r.idx) ? "" : "bg-slate-50/60 text-slate-400"}`}>
                        <td className="px-2 py-1.5 text-center"><input type="checkbox" className="h-4 w-4 accent-foni-navy" checked={pick.has(r.idx)} onChange={() => toggle(r.idx)} aria-label={`Pilih ${r.name}`} /></td>
                        <td className="px-2 py-1.5">{r.class}</td>
                        <td className="px-2 py-1.5 text-center tabular-nums">{r.rank ?? "–"}</td>
                        <td className="px-2 py-1.5 tabular-nums">{r.bib ?? "–"}</td>
                        <td className="px-2 py-1.5"><div className="font-medium text-slate-800">{r.name}</div><div className="text-[11px] text-slate-400">{r.club}</div></td>
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          {r.status === "ok" ? <span className="tabular-nums font-semibold text-slate-800">{r.time}</span> : <span className="font-semibold text-slate-700">{r.status.toUpperCase()}</span>}
                          {r.status !== "ok" ? <div className="text-[11px] text-slate-400" title={RESULT_STATUSES[r.status]}>{r.raw}</div> : null}
                        </td>
                        <td className="px-2 py-1.5">
                          <div className={`flex items-center gap-1.5 font-medium ${K.cls}`}><K.icon className="h-3.5 w-3.5 shrink-0" /> {r.pname ?? (pick.has(r.idx) ? "Akan ditambahkan sebagai peserta" : K.label)}</div>
                          {r.notes.length || (r.pid && !r.present) ? <div className="text-[11px] text-slate-500">{[...r.notes, ...(r.pid && !r.present ? ["Belum Hadir di registrasi ulang"] : [])].join(" · ")}</div> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-[12.5px] text-slate-700">
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-foni-navy" checked={markPresent} onChange={(e) => setMarkPresent(e.target.checked)} />
                <span>Tandai <b>Hadir</b> peserta yang punya hasil tapi belum registrasi ulang <span className="text-slate-400">(dibutuhkan untuk sertifikat)</span></span></label>
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-foni-navy" checked={markDns} onChange={(e) => setMarkDns(e.target.checked)} />
                <span>Tandai <b>DNS</b> untuk {data.dns?.length ?? 0} peserta Hadir yang tidak ada di berkas dan belum punya hasil
                  {data.dns?.length ? <span className="block text-[11.5px] text-slate-400">{data.dns.slice(0, 8).map((p) => `${p.name} (${p.class ?? "–"})`).join(", ")}{data.dns.length > 8 ? `, dan ${data.dns.length - 8} lainnya` : ""}</span> : null}</span></label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <span className="mr-auto text-[12px] text-slate-500">
                {chosen.length} baris dipilih{chosen.some((r) => r.kind === "none") ? ` · ${chosen.filter((r) => r.kind === "none").length} peserta baru` : ""}. Poin yang sudah diisi tidak berubah.
              </span>
              <Button type="button" variant="secondary" disabled={busy} onClick={reset}>Batal</Button>
              <Button type="button" disabled={busy || (!chosen.length && !markDns)} onClick={doSave}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan hasil
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
