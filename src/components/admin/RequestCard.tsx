import type { ReactNode } from "react";
import { Badge } from "@/components/admin/ui";
import { CR_STATUS, CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";
import StatusTimeline from "@/components/admin/StatusTimeline";
import type { StatusEvent } from "@/lib/audit";

const CR_TONES = { pending: { label: "Menunggu", tone: "warning" }, approved: { label: "Disetujui", tone: "success" }, rejected: { label: "Ditolak", tone: "danger" } } as const;
import { ageOn, fmtDateTime } from "@/lib/datetime";
import { checkClass } from "@/lib/athleteClass";

const TONE: Record<string, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", rejected: "danger" };
const LABELS: Record<string, string> = { name: "Nama", gender: "L/P", class: "Kelas", iof_id: "IOF ID", logo: "Logo", banner: "Banner", photo: "Foto", status: "Status", birth_date: "Tgl lahir", birth_place: "Tempat lahir", phone: "Telepon", email: "Email", address: "Alamat", joined_at: "Bergabung", si_card: "SI card", notes: "Catatan", founded_at: "Berdiri", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", youtube: "YouTube", website: "Situs web", officer_period_start: "Periode mulai", officer_period_end: "Periode selesai", chair_name: "Ketua", secretary_name: "Sekretaris", treasurer_name: "Bendahara", chair_phone: "WA ketua", secretary_phone: "WA sekretaris", treasurer_phone: "WA bendahara" };

export default function RequestCard({ cr, index, actions, history }: { cr: ChangeRequestRow; index?: number; actions?: ReactNode; history?: StatusEvent[] }) {
  const fmt = (iso: string) => fmtDateTime(iso);
  const entries = Object.entries(cr.payload ?? {}).flatMap(([k, v]): [string, unknown][] => {
    if (k === "points" && v && typeof v === "object") {
      return Object.entries(v as Record<string, unknown>).map(([code, n]) => [`Poin ${code.toUpperCase()}`, n]);
    }
    if ((k === "profile" || k === "private") && v && typeof v === "object") {
      return Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== "").map(([pk, x]) => [pk, x]);
    }
    if (k === "status") return [[k, v === "inactive" ? "Nonaktif" : "Aktif"]];
    if ((k === "logo" || k === "banner" || k === "photo") && v === "") return [[k, "(dikosongkan)"]];
    return v !== null && v !== "" && typeof v !== "object" ? [[k, v]] : [];
  });

  const pl = (cr.payload ?? {}) as Record<string, unknown>;
  const prof = (pl.profile && typeof pl.profile === "object" ? pl.profile : {}) as Record<string, unknown>;
  const birth = (prof.birth_date ?? pl.birth_date) as string | undefined;
  const clsCheck = typeof pl.class === "string" ? checkClass(pl.class, birth, cr.created_at) : null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-baseline gap-2">
          {index ? <span className="text-[12px] tabular-nums text-slate-400">{index}.</span> : null}
          <div>
            <span className="text-[14px] font-medium text-slate-900">{CR_TYPES[cr.type] ?? cr.type}</span>
            {cr.klub ? <span className="text-[13px] text-slate-500"> · {cr.klub.name} ({cr.klub.region})</span> : null}
          </div>
        </div>
        <Badge tone={TONE[cr.status]}>{CR_STATUS[cr.status]}</Badge>
      </div>

      {entries.length ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] sm:grid-cols-4">
          {entries.map(([k, v]) => (
            <div key={k}><dt className="text-[11.5px] text-slate-400">{LABELS[k] ?? k}</dt><dd className="font-medium text-slate-800">{typeof v === "string" && /^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noopener noreferrer" className="text-foni-navy underline underline-offset-2">Lihat gambar</a> : String(v)}{k === "birth_date" && ageOn(String(v), cr.created_at) !== null ? <span className="ml-1.5 font-normal text-slate-500">· {ageOn(String(v), cr.created_at)} tahun</span> : null}</dd></div>
          ))}
        </dl>
      ) : null}

      {clsCheck && clsCheck.status !== "ok" ? <p className={`mt-3 rounded-md px-3 py-2 text-[13px] ${clsCheck.status === "invalid" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{clsCheck.status === "invalid" ? "Kelas tidak sesuai usia saat diajukan: " : "Perhatian: "}{clsCheck.message}</p> : null}
      {cr.note ? <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan pengaju: {cr.note}</p> : null}
      {cr.review_note ? <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan peninjau: {cr.review_note}</p> : null}

      {history && history.length ? (
        <details className="mt-3 rounded-md border border-slate-100 bg-slate-50/60 px-3 py-2">
          <summary className="cursor-pointer select-none text-[12px] font-semibold text-slate-600">Pelacakan ({history.length} langkah)</summary>
          <div className="pt-2"><StatusTimeline events={history} labels={CR_TONES} current={cr.status} compact /></div>
        </details>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
        <span>Diajukan {fmt(cr.created_at)}{cr.reviewed_at ? ` · ditinjau ${fmt(cr.reviewed_at)}` : ""}</span>
        {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
      </div>
    </div>
  );
}
