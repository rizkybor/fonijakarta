import { CR_STATUS, CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";
import type { ReactNode } from "react";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
};

const LABELS: Record<string, string> = {
  name: "Nama", gender: "L/P", class: "Kelas", nre: "NRE", wre: "WRE",
};

export default function RequestCard({ cr, actions }: { cr: ChangeRequestRow; actions?: ReactNode }) {
  const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const entries = Object.entries(cr.payload ?? {}).filter(([, v]) => v !== null && v !== "");

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-sm font-black text-slate-900">{CR_TYPES[cr.type] ?? cr.type}</span>
          {cr.klub ? <span className="text-sm text-slate-500"> · {cr.klub.name} ({cr.klub.region})</span> : null}
        </div>
        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_STYLE[cr.status]}`}>{CR_STATUS[cr.status]}</span>
      </div>

      {entries.length ? (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-sm">
          {entries.map(([k, v]) => (
            <div key={k}><dt className="text-[11px] uppercase tracking-widest text-slate-400">{LABELS[k] ?? k}</dt><dd className="font-semibold text-slate-800">{String(v)}</dd></div>
          ))}
        </dl>
      ) : null}

      {cr.note ? <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2">Catatan pengaju: {cr.note}</p> : null}
      {cr.review_note ? <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2">Catatan peninjau: {cr.review_note}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Diajukan {fmt(cr.created_at)}{cr.reviewed_at ? ` · ditinjau ${fmt(cr.reviewed_at)}` : ""}</span>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
