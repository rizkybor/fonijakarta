import Link from "next/link";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";

type Counts = Record<string, { total: number; active: number; L: number; P: number }>;

/** Panel "Total per kelas" di Rekap atlet: kelas putra (M) & putri (W), klik untuk memfilter tabel. */
export default function AtletClassBreakdown({ counts, params, active }: { counts: Counts; params: Record<string, string | undefined>; active?: string }) {
  const href = (cls: string) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "class") sp.set(k, v);
    if (active?.toUpperCase() !== cls) sp.set("class", cls);
    const qs = sp.toString();
    return `/admin/atlet${qs ? `?${qs}` : ""}`;
  };
  const known = new Set<string>(ATHLETE_CLASSES);
  const extras = Object.keys(counts).filter((k) => !known.has(k)).sort();
  const rows = [
    { label: "Putra", code: "M", list: ATHLETE_CLASSES.filter((c) => c.startsWith("M")) as string[] },
    { label: "Putri", code: "W", list: ATHLETE_CLASSES.filter((c) => c.startsWith("W")) as string[] },
    ...(extras.length ? [{ label: "Lainnya", code: "", list: extras }] : []),
  ];
  const sum = (list: string[]) => list.reduce((n, c) => n + (counts[c]?.total ?? 0), 0);
  const filled = Object.values(counts).filter((c) => c.total > 0).length;

  return (
    <section className="mb-4 rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]" aria-labelledby="total-per-kelas">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-slate-100 px-4 py-3">
        <h2 id="total-per-kelas" className="text-[13px] font-bold text-slate-800">Total per kelas</h2>
        <p className="text-[11.5px] text-slate-400">{filled} kelas terisi · klik kelas untuk memfilter tabel{active ? <> · <Link href={href(active.toUpperCase())} className="font-semibold text-foni-navy hover:underline">hapus filter {active.toUpperCase()}</Link></> : null}</p>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4">
            <div className="flex shrink-0 items-baseline gap-2 md:w-28 md:flex-col md:gap-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{r.label}{r.code ? ` (${r.code})` : ""}</span>
              <span className="font-display text-lg leading-tight text-foni-navy tabular-nums">{sum(r.list)} <span className="text-[11px] font-sans font-medium text-slate-400">atlet</span></span>
            </div>
            <ul className="grid flex-1 grid-cols-5 gap-1.5 sm:grid-cols-7 xl:grid-cols-13">
              {r.list.map((c) => {
                const n = counts[c]?.total ?? 0, on = active?.toUpperCase() === c;
                if (c === "–") return (
                  <li key={c} className="col-span-2 flex flex-col items-center rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-center" title="Atlet yang kelasnya belum diisi">
                    <span className="text-[10.5px] font-bold tracking-wide text-slate-500">Tanpa kelas</span>
                    <span className="text-[15px] font-bold leading-tight text-slate-900 tabular-nums">{n}</span>
                  </li>
                );
                return (
                  <li key={c}>
                    <Link href={href(c)} title={n ? `${c}: ${n} atlet (${counts[c].active} aktif · L ${counts[c].L} / P ${counts[c].P})` : `${c}: belum ada atlet`}
                      className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-colors ${
                        on ? "border-foni-navy bg-foni-navy text-white"
                        : n ? "border-slate-200 bg-white hover:border-foni-navy/40 hover:bg-foni-navy/[0.03]"
                        : "border-dashed border-slate-200 bg-slate-50/60 text-slate-300 hover:border-slate-300"}`}>
                      <span className={`text-[10.5px] font-bold tracking-wide ${on ? "text-white/80" : n ? "text-slate-500" : ""}`}>{c}</span>
                      <span className={`text-[15px] font-bold leading-tight tabular-nums ${on ? "text-white" : n ? "text-slate-900" : ""}`}>{n}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
