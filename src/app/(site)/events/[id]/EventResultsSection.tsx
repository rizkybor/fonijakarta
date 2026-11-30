import { Download, FileText, ImageIcon, Sheet, Trophy } from "lucide-react";
import { fmtSize, resultKind, type EventResult } from "@/lib/validations/results";

type Item = EventResult & { url: string };

/** Bagian "Hasil lomba" di halaman event publik: dikelompokkan per kategori, gambar tampil sebagai pratinjau. */
export default function EventResultsSection({ results }: { results: Item[] }) {
  if (results.length === 0) return null;
  const groups = results.reduce<Record<string, Item[]>>((acc, r) => { const k = r.label ?? "Hasil lomba"; (acc[k] ??= []).push(r); return acc; }, {});
  return (
    <section id="hasil" className="mt-8 scroll-mt-32 rounded-4xl border border-slate-200 bg-white p-8 shadow-sm md:p-12">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-foni-orange/15 text-foni-orange"><Trophy className="h-5 w-5" /></span>
        <div>
          <h2 className="text-2xl font-black tracking-tight text-slate-900">Hasil lomba</h2>
          <p className="text-sm text-slate-500">{results.length} berkas · klik untuk melihat atau mengunduh</p>
        </div>
      </div>
      <div className="space-y-8">
        {Object.entries(groups).map(([label, items]) => {
          const images = items.filter((r) => resultKind(r.mime) === "image");
          const files = items.filter((r) => resultKind(r.mime) !== "image");
          return (
            <div key={label}>
              <div className="mb-3 flex items-center gap-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">{label}</h3>
                <div className="h-px flex-1 bg-slate-100" />
              </div>
              {files.length ? (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {files.map((r) => { const k = resultKind(r.mime); const I = k === "pdf" ? FileText : Sheet; return (
                    <li key={r.id}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-all hover:-translate-y-0.5 hover:border-foni-navy/20 hover:bg-white hover:shadow-md">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${k === "pdf" ? "bg-red-50 text-red-500" : "bg-emerald-50 text-emerald-600"}`}><I className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-slate-800 group-hover:text-foni-navy">{r.name}</span>
                          <span className="text-xs text-slate-400">{k === "pdf" ? "PDF" : "Spreadsheet"} · {fmtSize(r.size)}</span>
                        </span>
                        <Download className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-foni-orange" />
                      </a>
                    </li>
                  ); })}
                </ul>
              ) : null}
              {images.length ? (
                <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${files.length ? "mt-3" : ""}`}>
                  {images.map((r) => (
                    <a key={r.id} href={r.url} target="_blank" rel="noopener noreferrer" className="group relative block cursor-zoom-in overflow-hidden rounded-2xl border border-slate-100 bg-slate-50" title={r.name}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- gambar publik Supabase, dimuat malas */}
                      <img src={r.url} alt={`${label}: ${r.name}`} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-slate-900/70 to-transparent px-3 pb-2 pt-6 text-xs font-semibold text-white"><ImageIcon className="h-3.5 w-3.5" /><span className="truncate">{r.name}</span></span>
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
