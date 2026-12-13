"use client";

import { useActionState, useState } from "react";
import { fmtResultTime } from "@/lib/results/time";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { inputClass, selectClass, Badge } from "@/components/admin/ui";
import { RESULT_STATUS, type DelegationAthleteRow } from "@/lib/validations/delegasi";
import { saveResult } from "@/app/(admin)/admin/(dashboard)/delegasi/actions";

const TONE: Record<string, "neutral" | "success" | "warning" | "danger"> = { pending: "neutral", finish: "success", dnf: "warning", dsq: "danger", dns: "neutral" };
const fmtTime = fmtResultTime;

/** Tampilan hasil per atlet; klik Ubah untuk mengisi inline. Read-only bila `editable` false. */
export default function ResultEditor({ delegationId, row, editable }: { delegationId: string; row: DelegationAthleteRow; editable: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(saveResult.bind(null, delegationId, row.id), undefined);
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  if (state && "ok" in state && (state as { ok?: boolean }).ok && open) setOpen(false);

  if (!open) {
    return (
      <div className="flex items-center justify-end gap-2">
        <Badge tone={TONE[row.result_status]}>{row.result_status === "finish" ? `#${row.result_rank ?? "–"} · ${fmtTime(row.result_time)}` : RESULT_STATUS[row.result_status]}</Badge>
        {editable ? <button type="button" onClick={() => setOpen(true)} className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-slate-600 hover:bg-foni-navy/[0.06] hover:text-foni-navy"><Pencil className="h-3 w-3" /> {row.result_status === "pending" ? "Isi hasil" : "Ubah"}</button> : null}
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end justify-end gap-2">
      <label className="text-[11px] font-medium text-slate-500">Status<select name="result_status" defaultValue={row.result_status} className={`${selectClass} mt-0.5 h-8 w-40 text-[12.5px]`}>{Object.entries(RESULT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="text-[11px] font-medium text-slate-500">Waktu<input name="result_time" defaultValue={fmtTime(row.result_time) === "–" ? "" : fmtTime(row.result_time)} placeholder="MM:SS" className={`${inputClass} mt-0.5 h-8 w-24 text-[12.5px]`} /></label>
      <label className="text-[11px] font-medium text-slate-500">Urutan<input name="result_rank" type="number" min={1} defaultValue={row.result_rank ?? ""} className={`${inputClass} mt-0.5 h-8 w-20 text-[12.5px]`} /></label>
      <label className="text-[11px] font-medium text-slate-500">BIB<input name="bib" defaultValue={row.bib ?? ""} className={`${inputClass} mt-0.5 h-8 w-20 text-[12.5px]`} /></label>
      <label className="text-[11px] font-medium text-slate-500">Catatan<input name="notes" defaultValue={row.notes ?? ""} className={`${inputClass} mt-0.5 h-8 w-36 text-[12.5px]`} /></label>
      <button type="submit" disabled={pending} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-foni-navy px-3 text-[12.5px] font-semibold text-white hover:bg-foni-stardust disabled:opacity-60">{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Simpan</button>
      <button type="button" onClick={() => setOpen(false)} className="inline-flex h-8 cursor-pointer items-center rounded-full px-2 text-slate-500 hover:bg-slate-100" aria-label="Batal"><X className="h-3.5 w-3.5" /></button>
      {state?.error || Object.keys(fe).length ? <span className="basis-full text-right text-[11.5px] text-red-600">{state?.error} {Object.values(fe).filter(Boolean).join(" ")}</span> : null}
    </form>
  );
}
