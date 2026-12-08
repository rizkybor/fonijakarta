"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardPaste, Loader2, Upload } from "lucide-react";
import { Button, Notice, Table, TableWrap, Td, Th, buttonClass, textareaClass } from "@/components/admin/ui";
import { ORIGIN_TYPES } from "@/lib/participants";
import type { ImportResult, ImportRow } from "@/app/(admin)/admin/(dashboard)/peserta/actions";

const LEVEL: Record<ImportRow["level"], { label: string; cls: string }> = {
  ok: { label: "Siap", cls: "bg-emerald-50 text-emerald-700" },
  warn: { label: "Siap · cek", cls: "bg-amber-50 text-amber-700" },
  error: { label: "Ditolak", cls: "bg-red-50 text-red-700" },
  skip: { label: "Dilewati", cls: "bg-slate-100 text-slate-500" },
};

const SAMPLE = "Nama\tJenis kelamin\tTahun lahir\tWA\tKlub\tKelas\tSekolah/instansi\tKontak darurat\nBudi Santoso\tL\t2008\t081234567890\tNama Klub Anda\t\tSMAN 8 Jakarta\tIbu Sari 0812…";

export default function ParticipantImport({ preview, commit, backHref, klubRequired }: {
  preview: (text: string) => Promise<ImportResult>;
  commit: (text: string) => Promise<ImportResult>;
  backHref: string;
  klubRequired: boolean;
}) {
  const [text, setText] = useState("");
  const [res, setRes] = useState<ImportResult | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rows = res?.rows ?? [];
  const ready = rows.filter((r) => r.level === "ok" || r.level === "warn").length;
  const count = (l: ImportRow["level"]) => rows.filter((r) => r.level === l).length;

  if (res?.inserted != null && !res.error) {
    return (
      <div className="max-w-2xl space-y-4">
        <Notice tone="success">{res.inserted} peserta berhasil diimpor. {count("skip") ? `${count("skip")} baris dilewati karena sudah terdaftar. ` : ""}{count("error") ? `${count("error")} baris ditolak.` : ""}</Notice>
        <div className="flex gap-2">
          <Link href={backHref} className={buttonClass("primary", "md")}><CheckCircle2 className="h-4 w-4" /> Lihat daftar peserta</Link>
          <button type="button" className={buttonClass("secondary", "md")} onClick={() => { setRes(null); setText(""); setCheckedText(null); }}>Impor lagi</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[14px] font-semibold text-slate-900">1. Tempel data peserta</h2>
            <p className="mt-0.5 max-w-2xl text-[12.5px] text-slate-500">
              Di Excel atau Google Sheets, blok tabel <b>termasuk baris judul kolom</b>, salin (Ctrl/Cmd + C), lalu tempel di bawah. Kolom yang dikenali:
              Nama*, Jenis kelamin* (L/P), Tahun lahir (atau tanggal lahir), WA, Klub{klubRequired ? "*" : ""}, Kelas, Sekolah/instansi, Kontak darurat, Nomor dada, Catatan. Urutan kolom bebas.
            </p>
          </div>
          <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setText(SAMPLE)}><ClipboardPaste className="h-3.5 w-3.5" /> Contoh format</button>
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} spellCheck={false}
          className={`${textareaClass} font-mono text-[12px]`} placeholder={"Nama\tJenis kelamin\tTahun lahir\tWA\tKlub\n…"} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" disabled={pending || !text.trim()} onClick={() => start(async () => { const r = await preview(text); setRes(r); setCheckedText(text); })}>
            {pending && checkedText !== text ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Periksa data
          </Button>
          <span className="text-[12px] text-slate-400">Belum ada yang disimpan sampai Anda menekan Impor.</span>
        </div>
        {res?.error ? <Notice tone="danger">{res.error}</Notice> : null}
      </section>

      {rows.length ? (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[14px] font-semibold text-slate-900">2. Periksa hasil</h2>
              <p className="mt-0.5 text-[12.5px] text-slate-500">
                {ready} siap diimpor{count("warn") ? ` (${count("warn")} perlu dicek)` : ""} · {count("skip")} dilewati · {count("error")} ditolak.
                {res?.recognized?.length ? <span className="block text-[11.5px] text-slate-400">Kolom: {res.recognized.join(" · ")}</span> : null}
              </p>
            </div>
            <Button type="button" disabled={pending || !ready || checkedText !== text}
              onClick={() => start(async () => { const r = await commit(text); setRes(r); })}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Impor {ready} peserta
            </Button>
          </div>
          {checkedText !== text ? <Notice tone="warning">Teks berubah sejak diperiksa. Klik Periksa data lagi sebelum mengimpor.</Notice> : null}
          <TableWrap>
            <Table className="min-w-[900px]">
              <thead>
                <tr><Th align="right">Baris</Th><Th>Status</Th><Th>Nama</Th><Th>JK / lahir</Th><Th>Klub / asal</Th><Th>Kelas</Th><Th>Keterangan</Th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className="border-t border-slate-100 align-top">
                    <Td align="right" className="tabular-nums text-slate-400">{r.line}</Td>
                    <Td><span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${LEVEL[r.level].cls}`}>{LEVEL[r.level].label}</span></Td>
                    <Td className="font-medium text-slate-900">{r.name || <span className="text-slate-300">–</span>}</Td>
                    <Td className="whitespace-nowrap">{r.gender ?? "?"} · {r.birth_year ?? "–"}</Td>
                    <Td>{r.klub_name ?? (r.origin_name ? `${r.origin_name}` : ORIGIN_TYPES[r.origin_type])}</Td>
                    <Td className="font-semibold">{r.class ?? "–"}</Td>
                    <Td className="text-[12px]">
                      {r.note ? <span className="mr-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">{r.note}</span> : r.athlete_id ? <span className="mr-1 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">Tertaut atlet SISDAT</span> : null}
                      {r.messages.map((m, i) => <div key={i} className={r.level === "error" ? "text-red-600" : "text-slate-500"}>{m}</div>)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </section>
      ) : null}
    </div>
  );
}
