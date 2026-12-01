"use client";

import { useState } from "react";
import { Plus, Trash2, PenTool, RefreshCw } from "lucide-react";
import { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import { mappersOf, type MapperEntry, type MapperKind } from "@/lib/peta";

type Row = { key: number; kind: MapperKind; name: string; month: string; day: string; note: string };

const toRow = (m: MapperEntry, key: number): Row => ({
  key, kind: m.kind, name: m.name, note: m.note ?? "",
  month: m.date.length >= 7 ? m.date.slice(0, 7) : "",
  day: m.date.length === 10 ? String(Number(m.date.slice(8, 10))) : "",
});
const toEntry = (r: Row, year: string): MapperEntry => ({
  kind: r.kind, name: r.name.trim(), note: r.note.trim() || null,
  date: r.month ? (r.day ? `${r.month}-${r.day.padStart(2, "0")}` : r.month) : r.kind === "pembuat" && /^\d{4}$/.test(year) ? year : "",
});

/**
 * Riwayat mapper peta: pembuat pertama (boleh lebih dari satu) dan pembaruan berulang
 * dengan bulan/tanggal berbeda. Disimpan sebagai JSON di input tersembunyi `mappers`.
 */
export default function MapperHistory({ initial, year, suggestions = [], error }: { initial: unknown; year: string; suggestions?: string[]; error?: string }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const list = mappersOf(initial).map(toRow);
    return list.length ? list : [{ key: 0, kind: "pembuat", name: "", month: "", day: "", note: "" }];
  });
  const [next, setNext] = useState(() => rows.length + 1);
  const add = (kind: MapperKind) => { setRows((r) => [...r, { key: next, kind, name: "", month: "", day: "", note: "" }]); setNext((n) => n + 1); };
  const set = (key: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const remove = (key: number) => setRows((r) => r.filter((x) => x.key !== key));

  const value = JSON.stringify(rows.filter((r) => r.name.trim()).map((r) => toEntry(r, year)));
  const listId = "mapper-names";

  return (
    <div className="space-y-3">
      <input type="hidden" name="mappers" value={value} />
      <datalist id={listId}>{suggestions.map((n) => <option key={n} value={n} />)}</datalist>

      {rows.length === 0 ? <p className="rounded-md border border-dashed border-slate-200 px-3 py-3 text-[12.5px] text-slate-500">Belum ada mapper tercatat.</p> : null}
      <ul className="space-y-2.5">
        {rows.map((r, i) => (
          <li key={r.key} className={`rounded-lg border p-3 ${r.kind === "pembuat" ? "border-foni-navy/20 bg-foni-navy/[0.03]" : "border-slate-200 bg-white"}`}>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[180px_1fr]">
              <select aria-label={`Peran mapper ${i + 1}`} className={selectClass} value={r.kind} onChange={(e) => set(r.key, { kind: e.target.value as MapperKind })}>
                <option value="pembuat">Pembuat pertama</option>
                <option value="pembaruan">Pembaruan</option>
              </select>
              <input aria-label={`Nama mapper ${i + 1}`} className={inputClass} list={listId} value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} placeholder="Nama mapper" />
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_88px] gap-2.5 sm:grid-cols-[170px_88px_1fr_auto]">
              <input aria-label={`Bulan ${i + 1}`} type="month" className={inputClass} value={r.month} onChange={(e) => set(r.key, { month: e.target.value })} required={r.kind === "pembaruan" && Boolean(r.name.trim())} />
              <select aria-label={`Tanggal ${i + 1}`} className={selectClass} value={r.day} onChange={(e) => set(r.key, { day: e.target.value })} disabled={!r.month}>
                <option value="">Tgl –</option>
                {Array.from({ length: 31 }, (_, d) => <option key={d + 1} value={String(d + 1)}>{d + 1}</option>)}
              </select>
              <input aria-label={`Keterangan ${i + 1}`} className={`${inputClass} col-span-2 sm:col-span-1`} value={r.note} onChange={(e) => set(r.key, { note: e.target.value })} placeholder={r.kind === "pembuat" ? "Keterangan (opsional)" : "Yang diperbarui, mis. jalur & bangunan baru"} maxLength={120} />
              <button type="button" onClick={() => remove(r.key)} className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 sm:col-span-1" aria-label={`Hapus mapper ${i + 1}`}>
                <Trash2 className="h-3.5 w-3.5" /> <span className="sm:hidden">Hapus</span>
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => add("pembuat")} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-foni-navy hover:bg-slate-50"><Plus className="h-3.5 w-3.5" /><PenTool className="h-3.5 w-3.5" /> Pembuat</button>
        <button type="button" onClick={() => add("pembaruan")} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-foni-navy hover:bg-slate-50"><Plus className="h-3.5 w-3.5" /><RefreshCw className="h-3.5 w-3.5" /> Pembaruan</button>
      </div>
      {error ? <p className="text-[12.5px] font-medium text-red-600">{error}</p> : null}
      <p className="text-[12px] text-slate-500">Pembuat pertama: bulan opsional (bawaan: tahun pembuatan). Pembaruan: wajib bulan & tahun, tanggal opsional, bisa ditambah berkali-kali. Tahun pembaruan terakhir menentukan status Peta terbaru / Peta lama.</p>
    </div>
  );
}
