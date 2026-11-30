"use client";

import { Fragment, useMemo, useState } from "react";
import { iofProfileUrl } from "@/lib/iof";
import { ArrowDownAZ, ArrowUpDown, Search, Users, X, ArrowUpRight } from "lucide-react";
import Avatar from "@/components/Avatar";

export type RosterAthlete = { id: string; name: string; gender: string; class: string; photo: string | null; iof_id?: string | null; points: Record<string, number> };
export type RosterSystem = { id: string; code: string; name: string; description: string | null };

type SortKey = "name" | "class" | string; // string = system id

export default function Roster({ athletes, systems }: { athletes: RosterAthlete[]; systems: RosterSystem[] }) {
  const [q, setQ] = useState("");
  const [gender, setGender] = useState<"" | "L" | "P">("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "name", dir: "asc" });
  const needle = q.trim().toLowerCase();

  const rows = useMemo(() => {
    const list = athletes.filter((a) => (!needle || a.name.toLowerCase().includes(needle) || a.class.toLowerCase().includes(needle) || (a.iof_id ?? "").includes(needle)) && (!gender || a.gender === gender));
    const dir = sort.dir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      if (sort.key === "name") return a.name.localeCompare(b.name) * dir;
      if (sort.key === "class") return (a.class.localeCompare(b.class) || a.name.localeCompare(b.name)) * dir;
      const pa = a.points[sort.key] ?? 0, pb = b.points[sort.key] ?? 0;
      return (pa - pb) * dir || a.name.localeCompare(b.name);
    });
  }, [athletes, needle, gender, sort]);

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "class" ? "asc" : "desc" }));
  const sortTh = (label: string, k: SortKey, align: "left" | "right" = "left") => (
    <th scope="col" aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={`px-5 py-3.5 text-[11px] font-bold uppercase tracking-widest text-slate-400 ${align === "right" ? "text-right" : "text-left"}`}>
      <button type="button" onClick={() => toggle(k)} className={`inline-flex items-center gap-1 hover:text-foni-navy ${sort.key === k ? "text-foni-navy" : ""}`}>
        {label} {sort.key === k ? <ArrowDownAZ className={`h-3.5 w-3.5 ${sort.dir === "desc" ? "rotate-180" : ""}`} /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
      </button>
    </th>
  );

  return (
    <div className="overflow-hidden rounded-4xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:p-5">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau kelas…" className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-11 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-foni-navy focus:bg-white focus:ring-2 focus:ring-foni-navy/15" aria-label="Cari atlet" />
          {q ? <button type="button" onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Hapus"><X className="h-4 w-4" /></button> : null}
        </label>
        <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
          {([["", "Semua"], ["L", "Putra"], ["P", "Putri"]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setGender(v)} className={`rounded-xl px-3.5 py-2 transition ${gender === v ? "bg-white text-foni-navy shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{l}</button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500 md:ml-2">{rows.length} dari {athletes.length} atlet</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50/70">
              <th className="w-12 px-5 py-3.5 text-right text-[11px] font-bold uppercase tracking-widest text-slate-400">No</th>
              {sortTh("Nama", "name")}
              <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">L/P</th>
              {sortTh("Kelas", "class")}
              {systems.map((s) => <Fragment key={s.id}>{sortTh(s.name, s.id, "right")}</Fragment>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((a, i) => (
              <tr key={a.id} className="transition-colors hover:bg-foni-navy/[0.03]">
                <td className="px-5 py-4 text-right text-sm tabular-nums text-slate-400">{i + 1}</td>
                <td className="px-5 py-4"><span className="flex items-center gap-3"><Avatar src={a.photo} alt={a.name} size={40} /><span className="flex flex-col">
                  <span className="text-[15px] font-bold text-slate-900">{a.name}</span>
                  {a.iof_id ? (
                    <a href={iofProfileUrl(a.iof_id)} target="_blank" rel="noopener noreferrer" title="Profil di IOF World Ranking" className="mt-0.5 inline-flex w-fit items-center gap-1 text-[12px] font-semibold text-slate-500 hover:text-foni-navy hover:underline">
                      IOF ID {a.iof_id} <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ) : null}
                </span></span></td>
                <td className="px-5 py-4"><span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${a.gender === "P" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-700"}`} title={a.gender === "P" ? "Putri" : "Putra"}>{a.gender}</span></td>
                <td className="px-5 py-4"><span className="rounded-lg bg-foni-navy/5 px-2.5 py-1 text-xs font-bold tracking-wider text-foni-navy">{a.class}</span></td>
                {systems.map((s) => {
                  const v = a.points[s.id] ?? 0;
                  return <td key={s.id} className="px-5 py-4 text-right"><span className={`font-mono text-base font-bold tabular-nums ${v > 0 ? "text-slate-800" : "text-slate-300"}`}>{v > 0 ? v.toLocaleString("id-ID") : "–"}</span></td>;
                })}
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr><td colSpan={4 + systems.length} className="px-6 py-14 text-center">
                <Users className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                <p className="font-bold text-slate-700">{athletes.length === 0 ? "Belum ada atlet terdaftar di klub ini." : "Tidak ada atlet yang cocok."}</p>
                {athletes.length > 0 ? <p className="mt-1 text-sm text-slate-500">Ubah kata kunci atau filter.</p> : null}
              </td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {systems.length ? (
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
          {systems.map((s) => <span key={s.id}><span className="font-bold text-slate-700">{s.name}</span>{s.description ? ` = ${s.description}` : ""}</span>)}
          <span className="text-slate-400">Tanda – berarti belum memiliki poin. Klik judul kolom untuk mengurutkan.</span>
        </div>
      ) : null}
    </div>
  );
}
