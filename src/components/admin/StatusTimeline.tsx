import { Suspense } from "react";
import { fetchAccountLabels, labelOf, type StatusEvent } from "@/lib/audit";
import { fmtDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";
const DOT: Record<Tone, string> = { neutral: "bg-slate-300", info: "bg-foni-navy", success: "bg-emerald-500", warning: "bg-amber-400", danger: "bg-red-500" };

/**
 * Linimasa status (tracking) satu pengajuan: setiap perubahan status, oleh siapa, kapan (WIB), dan catatannya.
 * `events` dari fetchStatusHistory(); `labels` memetakan status → label & warna.
 */
async function StatusTimelineInner({ events, labels, current, compact = false }: {
  events: StatusEvent[];
  labels: Record<string, { label: string; tone: Tone } | string>;
  /** Status sekarang; ditandai sebagai langkah aktif. */
  current?: string;
  compact?: boolean;
}) {
  if (events.length === 0) return <p className="text-[12.5px] text-slate-400">Belum ada riwayat status. (Riwayat tercatat otomatis sejak migrasi 2000.)</p>;
  const names = await fetchAccountLabels(events.map((e) => e.actor));
  const meta = (s: string) => { const m = labels[s]; return typeof m === "string" ? { label: m, tone: "neutral" as Tone } : (m ?? { label: s, tone: "neutral" as Tone }); };

  return (
    <ol className={cn("relative ml-1.5 border-l border-slate-200", compact ? "space-y-2" : "space-y-3")}>
      {events.map((e, i) => {
        const m = meta(e.status); const last = i === events.length - 1;
        return (
          <li key={e.id} className="relative pl-4">
            <span className={cn("absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white", DOT[m.tone], last && current === e.status && "ring-foni-orange/40")} aria-hidden="true" />
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className={cn("text-[12.5px] font-semibold", last ? "text-foni-navy" : "text-slate-700")}>{m.label}</span>
              <span className="text-[11.5px] tabular-nums text-slate-400">{fmtDateTime(e.created_at)}</span>
              <span className="text-[11.5px] text-slate-400">oleh {labelOf(names, e.actor)}</span>
            </div>
            {e.note ? <div className={cn("mt-0.5 text-[12px] text-slate-600", !compact && "rounded-md bg-slate-50 px-2.5 py-1.5")}>{e.note}</div> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Dialirkan terpisah (Suspense) agar kueri tambahannya tidak menahan isi halaman. */
export default function StatusTimeline(props: Parameters<typeof StatusTimelineInner>[0]) {
  return <Suspense fallback={<div className="space-y-2" aria-hidden="true"><div className="h-3 w-2/3 rounded bg-slate-100" /><div className="h-3 w-1/2 rounded bg-slate-100" /></div>}><StatusTimelineInner {...props} /></Suspense>;
}
