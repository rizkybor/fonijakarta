import { Suspense } from "react";
import { Clock3, UserRound } from "lucide-react";
import { fetchAccountLabels, labelOf } from "@/lib/audit";
import { fmtDateTime } from "@/lib/datetime";

export type AuditRow = {
  created_at?: string | null; created_by?: string | null;
  updated_at?: string | null; updated_by?: string | null;
};

/**
 * Jejak audit: dibuat/diubah/disetujui oleh siapa dan kapan (WIB).
 * `extra` untuk peristiwa khusus seperti "Diajukan" atau "Disetujui".
 */
async function AuditTrailInner({ row, extra = [], className = "" }: {
  row: AuditRow;
  extra?: { label: string; at: string | null | undefined; by?: string | null }[];
  className?: string;
}) {
  const items = [
    { label: "Dibuat", at: row.created_at, by: row.created_by },
    ...extra,
    ...(row.updated_at && row.updated_at !== row.created_at ? [{ label: "Terakhir diubah", at: row.updated_at, by: row.updated_by }] : []),
  ].filter((i) => i.at);
  if (items.length === 0) return null;
  const labels = await fetchAccountLabels(items.map((i) => i.by));

  return (
    <div className={`rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-2.5 ${className}`}>
      <ul className="flex flex-wrap gap-x-6 gap-y-1.5 text-[12px] text-slate-500">
        {items.map((i) => (
          <li key={i.label} className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3 w-3 text-foni-orange" />
            <span className="font-semibold text-slate-600">{i.label}</span>
            <span className="tabular-nums">{fmtDateTime(i.at)}</span>
            {i.by !== undefined ? <span className="inline-flex items-center gap-1 text-slate-400"><UserRound className="h-3 w-3" />{labelOf(labels, i.by)}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Dialirkan terpisah (Suspense) agar kueri tambahannya tidak menahan isi halaman. */
export default function AuditTrail(props: Parameters<typeof AuditTrailInner>[0]) {
  return <Suspense fallback={<div className="h-9 rounded-lg border border-dashed border-slate-200 bg-slate-50/60" aria-hidden="true" />}><AuditTrailInner {...props} /></Suspense>;
}
