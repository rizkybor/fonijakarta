import type { ReactNode } from "react";
import { Badge } from "@/components/admin/ui";
import { CR_STATUS, CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";

const TONE: Record<string, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", rejected: "danger" };
const LABELS: Record<string, string> = { name: "Nama", gender: "L/P", class: "Kelas", logo: "Logo", banner: "Banner", photo: "Foto", status: "Status", birth_date: "Tgl lahir", birth_place: "Tempat lahir", phone: "Telepon", email: "Email", address: "Alamat", joined_at: "Bergabung", si_card: "SI card", notes: "Catatan" };

export default function RequestCard({ cr, index, actions }: { cr: ChangeRequestRow; index?: number; actions?: ReactNode }) {
  const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const entries = Object.entries(cr.payload ?? {}).flatMap(([k, v]): [string, unknown][] => {
    if (k === "points" && v && typeof v === "object") {
      return Object.entries(v as Record<string, unknown>).map(([code, n]) => [`Poin ${code.toUpperCase()}`, n]);
    }
    if (k === "profile" && v && typeof v === "object") {
      return Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== "").map(([pk, x]) => [pk, x]);
    }
    if (k === "status") return [[k, v === "inactive" ? "Nonaktif" : "Aktif"]];
    if ((k === "logo" || k === "banner" || k === "photo") && v === "") return [[k, "(dikosongkan)"]];
    return v !== null && v !== "" && typeof v !== "object" ? [[k, v]] : [];
  });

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
            <div key={k}><dt className="text-[11.5px] text-slate-400">{LABELS[k] ?? k}</dt><dd className="font-medium text-slate-800">{typeof v === "string" && /^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noopener noreferrer" className="text-foni-navy underline underline-offset-2">Lihat gambar</a> : String(v)}</dd></div>
          ))}
        </dl>
      ) : null}

      {cr.note ? <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan pengaju: {cr.note}</p> : null}
      {cr.review_note ? <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan peninjau: {cr.review_note}</p> : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
        <span>Diajukan {fmt(cr.created_at)}{cr.reviewed_at ? ` · ditinjau ${fmt(cr.reviewed_at)}` : ""}</span>
        {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
      </div>
    </div>
  );
}
