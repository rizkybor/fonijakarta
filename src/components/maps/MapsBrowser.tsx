"use client";

import { useMemo, useState } from "react";
import { Search, ChevronDown, X } from "lucide-react";
import MapCard, { type AppMap } from "@/components/maps/mapCard";
import { mapFreshness, mappersOf, FRESH_MAX_AGE } from "@/lib/peta";
import { MAP_KINDS, mapKindOf } from "@/lib/validations/peta";

const selectCls = "appearance-none w-full bg-white border border-slate-200 text-slate-700 h-10 md:h-11 pl-3.5 pr-9 rounded-lg text-[13px] md:text-sm font-bold cursor-pointer focus:outline-none focus:border-foni-navy transition-all";

/** Pencarian & filter galeri peta (nama, wilayah, jenis, mapper; status Peta terbaru / Peta lama). */
export default function MapsBrowser({ maps, regions, currentYear }: { maps: AppMap[]; regions: string[]; currentYear: number }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [fresh, setFresh] = useState("");
  const [region, setRegion] = useState("");

  const enriched = useMemo(() => maps.map((m) => {
    const mappers = mappersOf(m.mappers);
    const f = mapFreshness(m.year, mappers, m.latest_year, currentYear);
    const hay = [m.name, m.region, m.norm, m.contact_name ?? "", ...mappers.map((x) => x.name)].join(" ").toLowerCase();
    return { m, f, hay, kind: mapKindOf(m.norm) };
  }), [maps, currentYear]);

  const kinds = MAP_KINDS.filter((k) => enriched.some((e) => e.kind === k.value));
  const needle = q.trim().toLowerCase();
  const filtered = enriched.filter((e) =>
    (!needle || needle.split(/\s+/).every((w) => e.hay.includes(w)))
    && (!kind || e.kind === kind)
    && (!fresh || (fresh === "terbaru" ? e.f.fresh : !e.f.fresh))
    && (!region || e.m.region === region));
  const active = Boolean(needle || kind || fresh || region);
  const groups = regions.map((r) => ({ region: r, items: filtered.filter((e) => e.m.region === r) })).filter((g) => g.items.length);
  const reset = () => { setQ(""); setKind(""); setFresh(""); setRegion(""); };

  return (
    <>
      {/* Filter */}
      <section className="sticky top-[80px] lg:top-[96px] z-40 bg-white/85 backdrop-blur-xl border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 md:px-6 py-3 md:py-4">
          <div className="flex flex-col md:flex-row gap-2.5 md:gap-3 md:items-center">
            <label className="relative w-full md:w-80 lg:w-96">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari area, wilayah, atau mapper…"
                aria-label="Cari peta"
                className="w-full h-10 md:h-11 pl-10 pr-9 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:border-foni-navy focus:bg-white transition-all placeholder:text-slate-400"
              />
              {q ? <button type="button" onClick={() => setQ("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Hapus pencarian"><X className="w-4 h-4" /></button> : null}
            </label>
            <div className="grid grid-cols-3 gap-2 md:flex md:gap-3 md:ml-auto">
              <div className="relative">
                <select aria-label="Wilayah" value={region} onChange={(e) => setRegion(e.target.value)} className={selectCls}>
                  <option value="">Wilayah</option>
                  {regions.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select aria-label="Jenis peta" value={kind} onChange={(e) => setKind(e.target.value)} className={selectCls}>
                  <option value="">Jenis</option>
                  {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select aria-label="Status peta" value={fresh} onChange={(e) => setFresh(e.target.value)} className={selectCls}>
                  <option value="">Status</option>
                  <option value="terbaru">Peta terbaru</option>
                  <option value="lama">Peta lama</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>
          {active ? (
            <p className="mt-2 text-xs font-medium text-slate-500">
              <span className="font-bold text-slate-800">{filtered.length}</span> dari {maps.length} peta.
              <button type="button" onClick={reset} className="ml-2 font-bold text-foni-navy hover:underline">Reset</button>
            </p>
          ) : null}
        </div>
      </section>

      {/* Peta per wilayah */}
      <section className="py-8 md:py-16">
        <div className="max-w-7xl mx-auto px-5 md:px-6">
          <p className="mb-6 md:mb-10 text-[12.5px] md:text-sm text-slate-500">
            <span className="font-bold text-emerald-700">Peta terbaru</span>: dibuat atau diperbarui dalam {FRESH_MAX_AGE} tahun terakhir (≥ {currentYear - FRESH_MAX_AGE}).{" "}
            <span className="font-bold text-slate-700">Peta lama</span>: lebih dari itu. Bila pernah diperbarui, yang dihitung tahun pembaruan terakhir.
          </p>
          {groups.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-12 md:py-16 text-center text-slate-500">
              {active ? <>Tidak ada peta yang cocok. <button type="button" onClick={reset} className="font-bold text-foni-navy hover:underline">Reset filter</button></> : "Belum ada peta yang ditampilkan saat ini."}
            </div>
          ) : null}
          {groups.map(({ region: r, items }) => (
            <div key={r} className="mb-12 md:mb-20 last:mb-0">
              <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-8">
                <h2 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight">{r}</h2>
                <div className="h-0.5 flex-1 bg-slate-200"></div>
                <span className="text-xs md:text-sm font-bold text-slate-400">{items.length} Peta</span>
              </div>
              <div className="flex gap-4 md:gap-6 overflow-x-auto pb-6 md:pb-8 snap-x snap-mandatory hide-scrollbar -mx-5 px-5 md:mx-0 md:px-0">
                {items.map(({ m, f }) => <MapCard key={m.id} mapItem={m} freshness={f} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
