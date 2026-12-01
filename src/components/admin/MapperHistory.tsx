"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, Trash2, PenTool, RefreshCw, X } from "lucide-react";
import { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import { mappersOf, type MapperKind } from "@/lib/peta";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

type Row = { key: number; kind: MapperKind; names: string[]; draft: string; year: string; month: string; day: string; note: string };

const blank = (key: number, kind: MapperKind): Row => ({ key, kind, names: [], draft: "", year: "", month: "", day: "", note: "" });

/**
 * Riwayat mapper peta: pembuat pertama dan pembaruan berulang dengan bulan/tanggal berbeda.
 * Setiap entri bisa berisi lebih dari satu nama (tim pemetaan). Disimpan sebagai JSON di input `mappers`.
 */
export default function MapperHistory({ initial, year, suggestions = [], error }: { initial: unknown; year: string; suggestions?: string[]; error?: string }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const list = mappersOf(initial).map((m, i): Row => ({
      key: i, kind: m.kind, names: m.names, draft: "", note: m.note ?? "",
      year: m.date.length >= 7 || m.kind === "pembaruan" ? m.date.slice(0, 4) : "",
      month: m.date.length >= 7 ? m.date.slice(5, 7) : "",
      day: m.date.length === 10 ? String(Number(m.date.slice(8, 10))) : "",
    }));
    return list.length ? list : [blank(0, "pembuat")];
  });
  const [next, setNext] = useState(() => rows.length + 1);
  const add = (kind: MapperKind) => { setRows((r) => [...r, blank(next, kind)]); setNext((n) => n + 1); };
  const set = (key: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const remove = (key: number) => setRows((r) => r.filter((x) => x.key !== key));

  /** Tambahkan nama dari isian (boleh beberapa dipisah koma). */
  const commit = (row: Row, text = row.draft) => {
    const extra = text.split(/[,;\n]/).map((n) => n.trim()).filter((n) => n.length >= 2);
    if (!extra.length) { set(row.key, { draft: "" }); return; }
    const names = [...row.names];
    for (const n of extra) if (!names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n);
    set(row.key, { names: names.slice(0, 12), draft: "" });
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>, row: Row) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(row); }
    else if (e.key === "Backspace" && !row.draft && row.names.length) set(row.key, { names: row.names.slice(0, -1) });
  };

  const dateOf = (r: Row) => {
    if (r.year && r.month) return r.day ? `${r.year}-${r.month}-${r.day.padStart(2, "0")}` : `${r.year}-${r.month}`;
    if (r.year) return r.year;
    return r.kind === "pembuat" && /^\d{4}$/.test(year) ? year : "";
  };
  // Nama yang masih di isian (belum ditekan Enter) ikut tersimpan
  const value = JSON.stringify(rows
    .map((r) => ({ r, names: [...r.names, ...r.draft.split(/[,;]/).map((n) => n.trim()).filter((n) => n.length >= 2 && !r.names.includes(n))] }))
    .filter(({ names }) => names.length)
    .map(({ r, names }) => ({ kind: r.kind, names, date: dateOf(r), note: r.note.trim() || null })));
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
              {/* Nama: chip, bisa lebih dari satu */}
              <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1.5 focus-within:border-foni-navy focus-within:ring-2 focus-within:ring-foni-navy/15">
                {r.names.map((n) => (
                  <span key={n} className="inline-flex items-center gap-1 rounded-full bg-foni-navy/[0.07] py-0.5 pl-2.5 pr-1 text-[12.5px] font-medium text-foni-navy">
                    {n}
                    <button type="button" onClick={() => set(r.key, { names: r.names.filter((x) => x !== n) })} className="rounded-full p-0.5 text-foni-navy/60 hover:bg-foni-navy/10 hover:text-foni-navy" aria-label={`Hapus ${n}`}><X className="h-3 w-3" /></button>
                  </span>
                ))}
                <input
                  aria-label={`Nama mapper ${i + 1}`}
                  list={listId}
                  value={r.draft}
                  onChange={(e) => { const v = e.target.value; if (suggestions.includes(v)) commit(r, v); else set(r.key, { draft: v }); }}
                  onKeyDown={(e) => onKey(e, r)}
                  onBlur={() => commit(r)}
                  placeholder={r.names.length ? "Tambah nama lain…" : r.kind === "pembuat" ? "Nama pembuat peta, tekan Enter untuk menambah" : "Nama mapper pembaruan, tekan Enter untuk menambah"}
                  className="h-7 min-w-[10rem] flex-1 border-0 bg-transparent px-1 text-[13.5px] outline-none placeholder:text-slate-400"
                />
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_96px_84px] gap-2.5 sm:grid-cols-[150px_96px_84px_1fr_auto]">
              <select aria-label={`Bulan ${i + 1}`} className={selectClass} value={r.month} onChange={(e) => set(r.key, { month: e.target.value, ...(e.target.value ? {} : { day: "" }) })} required={r.kind === "pembaruan" && r.names.length > 0}>
                <option value="">{r.kind === "pembuat" ? "Bulan (opsional)" : "Bulan"}</option>
                {MONTHS.map((m, k) => <option key={m} value={String(k + 1).padStart(2, "0")}>{m}</option>)}
              </select>
              <input aria-label={`Tahun ${i + 1}`} inputMode="numeric" maxLength={4} className={inputClass} value={r.year} onChange={(e) => set(r.key, { year: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                placeholder={r.kind === "pembuat" && /^\d{4}$/.test(year) ? year : "Tahun"} required={r.kind === "pembaruan" && r.names.length > 0} />
              <select aria-label={`Tanggal ${i + 1}`} className={selectClass} value={r.day} onChange={(e) => set(r.key, { day: e.target.value })} disabled={!r.month}>
                <option value="">Tgl</option>
                {Array.from({ length: 31 }, (_, d) => <option key={d + 1} value={String(d + 1)}>{d + 1}</option>)}
              </select>
              <input aria-label={`Keterangan ${i + 1}`} className={`${inputClass} col-span-3 sm:col-span-1`} value={r.note} onChange={(e) => set(r.key, { note: e.target.value })} maxLength={120}
                placeholder={r.kind === "pembuat" ? "Keterangan (opsional)" : "Yang diperbarui, mis. jalur baru"} />
              <button type="button" onClick={() => remove(r.key)} className="col-span-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 sm:col-span-1" aria-label={`Hapus entri ${i + 1}`}>
                <Trash2 className="h-3.5 w-3.5" /> <span className="sm:hidden">Hapus entri</span>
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
      <p className="text-[12px] text-slate-500">Satu entri bisa berisi beberapa nama (tim pemetaan): ketik nama lalu tekan Enter atau koma, atau pilih dari daftar tenaga ahli. Pembuat pertama: bulan & tahun opsional (bawaan: tahun pembuatan). Pembaruan: wajib bulan & tahun, tanggal opsional. Tahun pembaruan terakhir menentukan status Peta terbaru / Peta lama.</p>
    </div>
  );
}
