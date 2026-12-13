"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Trophy } from "lucide-react";

export type Standing = { class: string | null; rank: number | null; name: string; origin: string | null; result_time: string | null; result_status: string | null; bib: string | null };

const STATUS: Record<string, string> = { dnf: "DNF", dsq: "DSQ", mp: "MP", dns: "DNS" };
const STATUS_HINT: Record<string, string> = { dnf: "Tidak finis", dsq: "Diskualifikasi", mp: "Salah / lewat pos", dns: "Tidak start" };
const ORDER = ["M10", "M12", "M14", "M16", "M18", "M20", "M21", "M35", "M40", "M45", "M50", "M55", "M60", "W10", "W12", "W14", "W16", "W18", "W20", "W21", "W35", "W40", "W45", "W50", "W55", "W60"];
const MEDAL = ["bg-amber-400 text-amber-950 ring-amber-500/30", "bg-slate-300 text-slate-800 ring-slate-400/40", "bg-orange-300 text-orange-950 ring-orange-400/40"];
/** Baris yang tampil sebelum "Tampilkan semua". */
const PREVIEW = 10;

const isOk = (r: Standing) => !r.result_status || r.result_status === "ok";
const fmt = (t: string | null) => (t ? t.replace(/^00:/, "") : "");
/** "45:12" / "1:02:33" → detik. */
function secs(t: string | null): number | null {
  if (!t) return null;
  const p = t.split(":").map(Number);
  if (p.some((n) => !Number.isFinite(n))) return null;
  return p.reduce((a, n) => a * 60 + n, 0);
}
function gap(d: number) {
  const h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  return `+${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`;
}

/** Hasil lomba per kelas (RPC event_results_public; hanya setelah panitia menerbitkan). */
export default function EventStandings({ rows }: { rows: Standing[] }) {
  const classes = useMemo(() => {
    const groups = new Map<string, Standing[]>();
    for (const r of rows) { const k = r.class ?? "Umum"; groups.set(k, [...(groups.get(k) ?? []), r]); }
    const ord = (c: string) => { const i = ORDER.indexOf(c); return i < 0 ? 999 : i; };
    return [...groups.entries()].sort((a, b) => ord(a[0]) - ord(b[0]) || a[0].localeCompare(b[0])).map(([name, list]) => {
      const finished = list.filter(isOk).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name, "id"));
      const others = list.filter((r) => !isOk(r)).sort((a, b) => (a.result_status ?? "").localeCompare(b.result_status ?? "") || a.name.localeCompare(b.name, "id"));
      return { name, finished, others, total: list.length };
    });
  }, [rows]);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  if (!classes.length) return null;
  const cur = classes[Math.min(active, classes.length - 1)];
  const best = secs(cur.finished[0]?.result_time ?? null);
  const all = [...cur.finished, ...cur.others];
  const shown = expanded ? all : all.slice(0, PREVIEW);
  const finishers = classes.reduce((n, c) => n + c.finished.length, 0);

  return (
    <section id="klasemen" className="mt-10 scroll-mt-32">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900"><Trophy className="h-6 w-6 text-foni-orange" /> Hasil lomba</h2>
        <p className="text-sm text-slate-500">{classes.length} kelas · {rows.length} peserta · {finishers} finis</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Tab kelas: satu kelas tampil dalam satu waktu agar halaman tidak memanjang. */}
        <div role="tablist" aria-label="Pilih kelas" className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2.5 [scrollbar-width:thin]">
          {classes.map((c, i) => {
            const on = c === cur;
            return (
              <button key={c.name} type="button" role="tab" aria-selected={on} onClick={() => { setActive(i); setExpanded(false); }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${on ? "bg-foni-navy text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-foni-navy"}`}>
                {c.name}
                <span className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${on ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"}`}>{c.total}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" aria-label={`Kelas ${cur.name}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4 pb-2 md:px-5">
            <h3 className="text-lg font-black text-foni-navy">Kelas {cur.name}</h3>
            <span className="text-xs text-slate-500">{cur.finished.length} finis{cur.others.length ? ` · ${cur.others.length} tidak finis/start` : ""}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="w-16 px-4 py-2 text-center md:px-5">Pos</th>
                  <th className="px-2 py-2">Nama</th>
                  <th className="hidden px-3 py-2 text-center sm:table-cell">No. dada</th>
                  <th className="px-3 py-2 text-right">Waktu</th>
                  <th className="hidden px-4 py-2 text-right sm:table-cell md:px-5">Selisih</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => {
                  const ok = isOk(r), t = secs(r.result_time);
                  const firstOther = !ok && (i === 0 || isOk(shown[i - 1]));
                  return [
                    firstOther ? (
                      <tr key={`sep-${i}`}><td colSpan={5} className="border-t border-slate-200 bg-slate-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 md:px-5">Tidak finis / tidak start</td></tr>
                    ) : null,
                    <tr key={`${r.name}-${i}`} className={`border-t border-slate-100 ${ok && r.rank != null && r.rank <= 3 ? "bg-amber-50/40" : ""}`}>
                      <td className="px-4 py-2.5 text-center md:px-5">
                        {!ok ? (
                          <span title={STATUS_HINT[r.result_status ?? ""]} className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-500">{STATUS[r.result_status ?? ""] ?? r.result_status}</span>
                        ) : r.rank != null && r.rank <= 3 ? (
                          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-black ring-2 ${MEDAL[r.rank - 1]}`}>{r.rank}</span>
                        ) : <span className="font-bold tabular-nums text-slate-700">{r.rank ?? "–"}</span>}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className={`font-semibold ${ok ? "text-slate-900" : "text-slate-500"}`}>{r.name}</div>
                        {r.origin ? <div className="text-xs text-slate-500">{r.origin}</div> : null}
                      </td>
                      <td className="hidden px-3 py-2.5 text-center tabular-nums text-slate-500 sm:table-cell">{r.bib ?? "–"}</td>
                      <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${ok ? "text-slate-900" : "text-slate-400"}`}>{ok ? fmt(r.result_time) || "–" : "–"}</td>
                      <td className="hidden px-4 py-2.5 text-right tabular-nums text-slate-400 sm:table-cell md:px-5">
                        {ok && best != null && t != null ? (t === best && r.rank === 1 ? "" : gap(t - best)) : ""}
                      </td>
                    </tr>,
                  ];
                })}
              </tbody>
            </table>
          </div>
          {all.length > PREVIEW ? (
            <button type="button" onClick={() => setExpanded((v) => !v)}
              className="flex w-full items-center justify-center gap-1.5 border-t border-slate-100 py-3 text-sm font-semibold text-foni-navy hover:bg-slate-50">
              {expanded ? "Tampilkan lebih sedikit" : `Tampilkan semua (${all.length})`}
              <ChevronDown className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`} />
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
