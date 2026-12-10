"use client";
import CertRibbon from "@/components/keanggotaan/CertRibbon";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Users, ChevronDown, ChevronRight, ShieldCheck, Map, Navigation, CheckCircle2, Phone, X } from "lucide-react";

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
      <div className="sticky top-[calc(var(--nav-h,80px)+8px)] z-20 transition-[top] duration-500 ease-out mb-6 rounded-2xl border border-slate-200 bg-white/95 p-2.5 shadow-sm backdrop-blur md:mb-8 md:rounded-3xl md:p-4">
        <div className="flex items-center gap-2 md:gap-3">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 md:left-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari klub atau ahli…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm md:h-12 md:rounded-2xl md:pl-11 md:pr-10 font-medium text-slate-800 outline-none transition focus:border-foni-navy focus:bg-white focus:ring-2 focus:ring-foni-navy/15"
              aria-label="Cari"
            />
            {q ? <button type="button" onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Hapus pencarian"><X className="h-4 w-4" /></button> : null}
          </label>
          <label className="flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 md:h-12 md:rounded-2xl md:px-4 md:text-sm" title="Hanya klub terdaftar">
            <input type="checkbox" checked={onlyRegistered} onChange={(e) => setOnlyRegistered(e.target.checked)} className="h-4 w-4 accent-foni-navy" />
            <span className="md:hidden">Terdaftar</span><span className="hidden md:inline">Hanya klub terdaftar</span>
          </label>
        </div>
        <div className="-mx-2.5 mt-2.5 flex gap-2 overflow-x-auto px-2.5 [scrollbar-width:none] md:mx-0 md:mt-3 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
          <button type="button" onClick={() => setRegion("")} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition md:px-3.5 ${!region ? "bg-foni-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Semua wilayah</button>
          {regions.map((r) => {
            const n = clubs.filter((c) => c.region === r).length;
            return (
              <button key={r} type="button" onClick={() => setRegion(region === r ? "" : r)} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition md:px-3.5 ${region === r ? "bg-foni-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                {r} <span className={`ml-1 ${region === r ? "text-foni-orange" : "text-slate-400"}`}>{n}</span>
              </button>
            );
          })}
        </div>
        {active ? (
          <p className="mt-2.5 text-xs font-medium text-slate-500 md:mt-3">
            Menampilkan <span className="font-bold text-slate-800">{filteredClubs.length}</span> klub dan <span className="font-bold text-slate-800">{filteredSdm.length}</span> tenaga ahli.
            <button type="button" onClick={() => { setQ(""); setRegion(""); setOnlyRegistered(false); }} className="ml-2 font-bold text-foni-navy underline-offset-2 hover:underline">Reset</button>
          </p>
        ) : null}
      </div>

      {/* Per wilayah */}
      <div className="space-y-8 md:space-y-10">
        {visibleRegions.map((r) => {
          const rc = filteredClubs.filter((c) => c.region === r);
          const rs = filteredSdm.filter((s) => s.region === r);
          if (active && rc.length === 0 && rs.length === 0) return null;
          const totalAthletes = rc.reduce((a, c) => a + c.athletes, 0);
          return (
            <section key={r} id={r.toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-40">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3 md:mb-5">
                <div>
                  <h2 className="text-xl font-black tracking-tight text-slate-900 md:text-3xl">{r}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 md:mt-1 md:text-sm">
                    {rc.length} klub · {totalAthletes} atlet · {rs.length} tenaga ahli
                  </p>
                </div>
                <span className="h-0.5 w-10 rounded-full bg-foni-orange md:w-16" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-5">
                {/* Klub */}
                <div className="lg:col-span-3">
                  <h3 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400 md:mb-3"><Users className="h-3.5 w-3.5" /> Klub</h3>
                  {rc.length ? (
                    <ClubGrid key={`${r}|${needle}|${onlyRegistered}`} clubs={rc} />
                  ) : (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-5 text-center text-sm text-slate-500 md:rounded-2xl md:px-5 md:py-8">Belum ada klub {active ? "yang cocok" : "di wilayah ini"}.</p>
                  )}
                </div>

                {/* Tenaga ahli */}
                <div className="lg:col-span-2">
                  <h3 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400 md:mb-3"><ShieldCheck className="h-3.5 w-3.5" /> Tenaga ahli</h3>
                  {rs.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 md:rounded-2xl md:py-4">Belum ada tenaga ahli {active ? "yang cocok" : "terdaftar di wilayah ini"}.</p>
                  ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white md:rounded-2xl">
                    {(["mapper", "planner", "adviser"] as const).filter((role) => rs.some((s) => s.role === role)).map((role) => {
                      const list = rs.filter((s) => s.role === role);
                      const info = ROLE_INFO[role];
                      return (
                        <div key={role} className="p-3 md:p-4">
                          <div className="mb-2 flex items-center gap-2">
                            <info.icon className="h-4 w-4 text-foni-navy" />
                            <span className="text-sm font-bold text-slate-900">{info.label}</span>
                            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{list.length}</span>
                          </div>
                          {list.length ? (
                            <SdmList key={`${role}|${needle}`} list={list} />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
        {active && filteredClubs.length === 0 && filteredSdm.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-10 text-center md:rounded-3xl md:px-6 md:py-14">
            <p className="text-base font-bold text-slate-800">Tidak ada hasil untuk “{q}”</p>
            <p className="mt-1 text-sm text-slate-500">Coba kata kunci lain atau pilih wilayah berbeda.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Daftar tenaga ahli per peran: 4 pertama, sisanya lewat tombol "Lihat semua". */
function SdmList({ list }: { list: SdmItem[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, SDM_INITIAL);
  return (
    <>
      <ul className="space-y-2">
        {shown.map((s) => {
          const wa = waLink(s.phone);
          return (
            <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0"><span className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold text-slate-800">{s.name}</span><CertRibbon certified={s.certified} compact /></span>{s.klub_id ? <a href={`/keanggotaan/${s.klub_id}`} className="relative z-10 block cursor-pointer truncate text-xs font-semibold text-foni-navy hover:underline">{s.club}</a> : <span className="block truncate text-xs text-slate-500">{s.club}</span>}</span>
              {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"><Phone className="h-3 w-3" /> Hubungi</a> : <span className="shrink-0 font-mono text-[11px] text-slate-400">{s.phone}</span>}
            </li>
          );
        })}
      </ul>
      {list.length > SDM_INITIAL ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-foni-navy hover:underline">
          {all ? "Tampilkan lebih sedikit" : `Lihat semua (${list.length})`}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${all ? "rotate-180" : ""}`} />
        </button>
      ) : null}
    </>
  );
}

const CLUB_PAGE = 8;
const SDM_INITIAL = 4;
const initials = (name: string) => name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * Kartu klub satu wilayah. Ponsel: 2 kolom ringkas (logo di atas, nama 2 baris).
 * Tablet ke atas: kartu mendatar 2 kolom. Ditampilkan bertahap (8 per halaman):
 * bertambah otomatis saat ujung daftar terlihat (infinite scroll), dengan tombol cadangan.
 */
function ClubGrid({ clubs }: { clubs: ClubItem[] }) {
  const [limit, setLimit] = useState(CLUB_PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = clubs.length - limit;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || more <= 0) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setLimit((l) => l + CLUB_PAGE);
    }, { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more]);

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 md:gap-3">
        {clubs.slice(0, limit).map((c) => (
          <li key={c.id}>
            <Link href={`/keanggotaan/${c.id}`} className="group flex h-full flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-center transition-all sm:flex-row sm:gap-3 sm:p-3 sm:text-left md:gap-4 md:rounded-2xl md:p-4 hover:-translate-y-0.5 hover:border-foni-navy hover:shadow-lg hover:shadow-foni-navy/5">
              {c.logo ? <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white sm:h-10 sm:w-10 md:h-11 md:w-11 md:rounded-xl"><Image src={c.logo} alt="" fill unoptimized sizes="44px" className="object-contain p-1" /></span> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-sm font-black text-foni-orange sm:h-10 sm:w-10 md:h-11 md:w-11 md:rounded-xl">{initials(c.name)}</span>}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[12.5px] font-bold leading-snug text-slate-900 group-hover:text-foni-navy sm:line-clamp-1 sm:text-sm md:text-[15px]">{c.name}</span>
                <span className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[11px] text-slate-500 sm:mt-0.5 sm:justify-start sm:gap-x-2 sm:text-xs">
                  <span className="font-semibold">{c.athletes} atlet</span>
                  {c.registered
                    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 sm:px-2 sm:text-[11px]" title="Klub terdaftar"><ShieldCheck className="h-3 w-3" /><span className="hidden sm:inline">Terdaftar</span></span>
                    : <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 sm:px-2 sm:text-[11px]">Belum<span className="hidden sm:inline"> terdaftar</span></span>}
                </span>
              </span>
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-foni-orange sm:block" />
            </Link>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <div ref={sentinel} className="mt-3 flex justify-center">
          <button type="button" onClick={() => setLimit((l) => l + CLUB_PAGE)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:border-foni-navy hover:text-foni-navy">
            Tampilkan {Math.min(more, CLUB_PAGE)} klub lagi <span className="font-medium text-slate-400">({more} tersisa)</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : clubs.length > CLUB_PAGE ? (
        <p className="mt-3 text-center text-[11px] font-medium text-slate-400">Semua {clubs.length} klub ditampilkan</p>
      ) : null}
    </>
  );
}
