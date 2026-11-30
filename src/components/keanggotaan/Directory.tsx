"use client";
import CertRibbon from "@/components/keanggotaan/CertRibbon";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Users, ChevronRight, ShieldCheck, Map, Navigation, CheckCircle2, Phone, X } from "lucide-react";

export type ClubItem = { id: string; name: string; region: string; registered: boolean; athletes: number; logo: string | null };
export type SdmItem = { id: string; region: string; role: "mapper" | "planner" | "adviser"; name: string; phone: string; club: string; klub_id?: string | null; certified?: boolean };

export const ROLE_INFO = {
  mapper: { label: "Mapper", desc: "Pembuat & pemutakhir peta orienteering", icon: Map },
  planner: { label: "Course Planner", desc: "Perancang lintasan dan titik kontrol lomba", icon: Navigation },
  adviser: { label: "Event Adviser", desc: "Pengawas mutu teknis penyelenggaraan event", icon: CheckCircle2 },
} as const;

const waLink = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  if (!d || /x/i.test(phone)) return null;
  return `https://wa.me/${d.startsWith("0") ? "62" + d.slice(1) : d}`;
};

export default function Directory({ regions, clubs, sdm }: { regions: string[]; clubs: ClubItem[]; sdm: SdmItem[] }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string>("");
  const [onlyRegistered, setOnlyRegistered] = useState(false);
  const needle = q.trim().toLowerCase();

  const filteredClubs = useMemo(
    () => clubs.filter((c) => (!needle || c.name.toLowerCase().includes(needle)) && (!region || c.region === region) && (!onlyRegistered || c.registered)),
    [clubs, needle, region, onlyRegistered],
  );
  const filteredSdm = useMemo(
    () => sdm.filter((s) => (!needle || s.name.toLowerCase().includes(needle) || s.club.toLowerCase().includes(needle)) && (!region || s.region === region)),
    [sdm, needle, region],
  );
  const visibleRegions = regions.filter((r) => !region || r === region);
  const active = needle || region || onlyRegistered;

  return (
    <div>
      {/* Pencarian & filter */}
      <div className="sticky top-20 z-20 mb-8 rounded-3xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur md:p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama klub atau tenaga ahli…"
              className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-11 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-foni-navy focus:bg-white focus:ring-2 focus:ring-foni-navy/15"
              aria-label="Cari"
            />
            {q ? <button type="button" onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Hapus pencarian"><X className="h-4 w-4" /></button> : null}
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 md:py-0 md:h-12">
            <input type="checkbox" checked={onlyRegistered} onChange={(e) => setOnlyRegistered(e.target.checked)} className="h-4 w-4 accent-foni-navy" />
            Hanya klub terdaftar
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setRegion("")} className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${!region ? "bg-foni-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Semua wilayah</button>
          {regions.map((r) => {
            const n = clubs.filter((c) => c.region === r).length;
            return (
              <button key={r} type="button" onClick={() => setRegion(region === r ? "" : r)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${region === r ? "bg-foni-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                {r} <span className={`ml-1 ${region === r ? "text-foni-orange" : "text-slate-400"}`}>{n}</span>
              </button>
            );
          })}
        </div>
        {active ? (
          <p className="mt-3 text-xs font-medium text-slate-500">
            Menampilkan <span className="font-bold text-slate-800">{filteredClubs.length}</span> klub dan <span className="font-bold text-slate-800">{filteredSdm.length}</span> tenaga ahli.
            <button type="button" onClick={() => { setQ(""); setRegion(""); setOnlyRegistered(false); }} className="ml-2 font-bold text-foni-navy underline-offset-2 hover:underline">Reset</button>
          </p>
        ) : null}
      </div>

      {/* Per wilayah */}
      <div className="space-y-10">
        {visibleRegions.map((r) => {
          const rc = filteredClubs.filter((c) => c.region === r);
          const rs = filteredSdm.filter((s) => s.region === r);
          if (active && rc.length === 0 && rs.length === 0) return null;
          const totalAthletes = rc.reduce((a, c) => a + c.athletes, 0);
          return (
            <section key={r} id={r.toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-40">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-slate-900 md:text-3xl">{r}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {rc.length} klub · {totalAthletes} atlet · {rs.length} tenaga ahli
                  </p>
                </div>
                <span className="h-0.5 w-16 rounded-full bg-foni-orange" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                {/* Klub */}
                <div className="lg:col-span-3">
                  <h3 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><Users className="h-3.5 w-3.5" /> Klub</h3>
                  {rc.length ? (
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {rc.map((c) => (
                        <li key={c.id}>
                          <Link href={`/keanggotaan/${c.id}`} className="group flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-foni-navy hover:shadow-lg hover:shadow-foni-navy/5">
                            {c.logo ? <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white"><Image src={c.logo} alt="" fill unoptimized sizes="44px" className="object-contain p-1" /></span> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-foni-navy text-sm font-black text-foni-orange">{c.name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[15px] font-bold text-slate-900 group-hover:text-foni-navy">{c.name}</span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                <span className="font-semibold">{c.athletes} atlet</span>
                                {c.registered ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"><ShieldCheck className="h-3 w-3" /> Terdaftar</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">Belum terdaftar</span>}
                              </span>
                            </span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-foni-orange" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">Belum ada klub {active ? "yang cocok" : "di wilayah ini"}.</p>
                  )}
                </div>

                {/* Tenaga ahli */}
                <div className="lg:col-span-2">
                  <h3 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> Tenaga ahli</h3>
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                    {(["mapper", "planner", "adviser"] as const).map((role) => {
                      const list = rs.filter((s) => s.role === role);
                      const info = ROLE_INFO[role];
                      return (
                        <div key={role} className="p-4">
                          <div className="mb-2 flex items-center gap-2">
                            <info.icon className="h-4 w-4 text-foni-navy" />
                            <span className="text-sm font-bold text-slate-900">{info.label}</span>
                            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{list.length}</span>
                          </div>
                          {list.length ? (
                            <ul className="space-y-2">
                              {list.map((s) => {
                                const wa = waLink(s.phone);
                                return (
                                  <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                                    <span className="min-w-0"><span className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold text-slate-800">{s.name}</span><CertRibbon certified={s.certified} compact /></span>{s.klub_id ? <a href={`/keanggotaan/${s.klub_id}`} className="relative z-10 block cursor-pointer truncate text-xs font-semibold text-foni-navy hover:underline">{s.club}</a> : <span className="block truncate text-xs text-slate-500">{s.club}</span>}</span>
                                    {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"><Phone className="h-3 w-3" /> Hubungi</a> : <span className="shrink-0 font-mono text-[11px] text-slate-400">{s.phone}</span>}
                                  </li>
                                );
                              })}
                            </ul>
                          ) : <p className="text-xs text-slate-400">Belum ada.</p>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
        {active && filteredClubs.length === 0 && filteredSdm.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <p className="text-base font-bold text-slate-800">Tidak ada hasil untuk “{q}”</p>
            <p className="mt-1 text-sm text-slate-500">Coba kata kunci lain atau pilih wilayah berbeda.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
