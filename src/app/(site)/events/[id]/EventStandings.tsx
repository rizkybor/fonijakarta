import { Trophy } from "lucide-react";

export type Standing = { class: string | null; rank: number | null; name: string; origin: string | null; result_time: string | null; result_status: string | null; bib: string | null };

const STATUS: Record<string, string> = { dnf: "DNF", dsq: "DSQ", mp: "MP", dns: "DNS" };
const ORDER = ["M10", "M12", "M14", "M16", "M18", "M20", "M21", "M35", "M40", "M45", "M50", "M55", "M60", "W10", "W12", "W14", "W16", "W18", "W20", "W21", "W35", "W40", "W45", "W50", "W55", "W60"];

/** Hasil lomba per kelas (RPC event_results_public; hanya setelah panitia menerbitkan). */
export default function EventStandings({ rows }: { rows: Standing[] }) {
  if (!rows.length) return null;
  const groups = new Map<string, Standing[]>();
  for (const r of rows) { const k = r.class ?? "Umum"; groups.set(k, [...(groups.get(k) ?? []), r]); }
  const ord = (c: string) => { const i = ORDER.indexOf(c); return i < 0 ? 999 : i; };
  return (
    <section id="klasemen" className="mt-10 scroll-mt-32">
      <h2 className="mb-4 flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900"><Trophy className="h-6 w-6 text-foni-orange" /> Hasil lomba</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[...groups.entries()].sort((a, b) => ord(a[0]) - ord(b[0]) || a[0].localeCompare(b[0])).map(([cls, list]) => (
          <div key={cls} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="bg-foni-navy px-4 py-2.5 text-sm font-bold text-white">Kelas {cls}</div>
            <table className="w-full text-sm">
              <tbody>
                {list.map((r, i) => (
                  <tr key={`${r.name}-${i}`} className="border-t border-slate-100 first:border-t-0">
                    <td className="w-10 px-3 py-2 text-center font-black tabular-nums text-foni-navy">{r.result_status && r.result_status !== "ok" ? <span className="text-[11px] font-bold text-slate-400">{STATUS[r.result_status] ?? r.result_status}</span> : r.rank ?? "–"}</td>
                    <td className="px-2 py-2"><div className="font-semibold text-slate-900">{r.name}</div>{r.origin ? <div className="text-xs text-slate-500">{r.origin}</div> : null}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-600">{r.result_time ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}
