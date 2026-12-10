import type { ReactNode } from "react";
import { ArrowRight, Info } from "lucide-react";
import { Badge } from "@/components/admin/ui";
import { CR_STATUS, CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";
import StatusTimeline from "@/components/admin/StatusTimeline";
import type { StatusEvent } from "@/lib/audit";
import { ageOn, fmtDateTime } from "@/lib/datetime";
import { checkClass } from "@/lib/athleteClass";
import { diffRequest, flattenPayload, type CurrentData } from "@/lib/changeRequestView";

const CR_TONES = { pending: { label: "Menunggu", tone: "warning" }, approved: { label: "Disetujui", tone: "success" }, rejected: { label: "Ditolak", tone: "danger" } } as const;
const TONE: Record<string, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", rejected: "danger" };
/** Warna badge per jenis pengajuan. */
const TYPE_STYLE: Record<string, string> = {
  athlete_create: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  athlete_update: "bg-sky-50 text-sky-700 ring-sky-200",
  athlete_delete: "bg-red-50 text-red-700 ring-red-200",
  klub_update: "bg-violet-50 text-violet-700 ring-violet-200",
};
const LABELS: Record<string, string> = { name: "Nama", gender: "L/P", class: "Kelas", iof_id: "IOF ID", logo: "Logo", banner: "Banner", photo: "Foto", status: "Status", birth_date: "Tgl lahir", birth_place: "Tempat lahir", phone: "Telepon", email: "Email", address: "Alamat", joined_at: "Bergabung", si_card: "SI card", notes: "Catatan", founded_at: "Berdiri", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", youtube: "YouTube", website: "Situs web", officer_period_start: "Periode mulai", officer_period_end: "Periode selesai", chair_name: "Ketua", secretary_name: "Sekretaris", treasurer_name: "Bendahara", chair_phone: "WA ketua", secretary_phone: "WA sekretaris", treasurer_phone: "WA bendahara" };
const label = (k: string) => (k.startsWith("pt:") ? `Poin ${k.slice(3)}` : LABELS[k] ?? k);
const blank = (v: unknown) => v == null || (typeof v === "string" && v.trim() === "");

function Value({ k, v, at, muted }: { k: string; v: unknown; at: string; muted?: boolean }) {
  if (blank(v)) return <span className="italic text-slate-400">{k === "photo" || k === "logo" || k === "banner" ? "(tanpa gambar)" : "(kosong)"}</span>;
  const s = String(v);
  if (/^https?:\/\//.test(s)) return <a href={s} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 ${muted ? "text-slate-500" : "text-foni-navy"}`}>Lihat gambar</a>;
  if (k === "status") return <>{s === "inactive" ? "Nonaktif" : "Aktif"}</>;
  if (k === "gender") return <>{s === "P" ? "P (putri)" : s === "L" ? "L (putra)" : s}</>;
  const age = k === "birth_date" ? ageOn(s, at) : null;
  return <>{s}{age !== null ? <span className="ml-1 font-normal text-slate-400">· {age} th</span> : null}</>;
}

export default function RequestCard({ cr, index, actions, history, current }: {
  cr: ChangeRequestRow; index?: number; actions?: ReactNode; history?: StatusEvent[];
  /** Data saat ini dari atlet/klub target (untuk tampilan sebelum → sesudah). */
  current?: CurrentData | null;
}) {
  const pending = cr.status === "pending";
  const flat = flattenPayload(cr.payload);
  const klub = cr.klub ? `${cr.klub.name}` : "klub";
  const isUpdate = cr.type === "athlete_update" || cr.type === "klub_update";
  // Bandingkan hanya saat masih menunggu: setelah disetujui data saat ini sudah sama dengan pengajuan.
  const diff = isUpdate && pending && current ? diffRequest(flat, current.values) : null;

  const birth = flat.birth_date as string | undefined;
  const clsCheck = typeof flat.class === "string" && cr.type !== "athlete_delete" ? checkClass(flat.class, birth ?? (current?.values.birth_date as string | undefined), cr.created_at) : null;

  // Pengajuan baru / riwayat: tampilkan isian yang terisi saja (status aktif & poin 0 dianggap bawaan).
  const fields = Object.entries(flat).filter(([k, v]) => !blank(v) && !(k === "status" && v === "active") && !(k.startsWith("pt:") && !Number(v)) && !(cr.type === "athlete_delete" && k === "name"));
  const targetName = cr.type === "athlete_delete" || cr.type === "athlete_update" ? (current?.name ?? (flat.name as string | undefined)) : undefined;

  const effect = !pending ? null
    : cr.type === "athlete_create" ? <>Atlet <b>{String(flat.name ?? "")}</b> dibuat di {klub} dan otomatis mendapat nomor FIDI.</>
    : cr.type === "athlete_update" ? (diff ? (diff.changed.length ? <>{diff.changed.length} data atlet <b>{targetName}</b> diperbarui.</> : <>Tidak ada data yang berubah.</>) : <>Data atlet <b>{targetName}</b> diperbarui.</>)
    : cr.type === "athlete_delete" ? <>Atlet <b>{targetName}</b>{current?.memberNo ? ` (${current.memberNo})` : ""} dihapus permanen dari {klub}. Atlet yang sudah pernah ikut event/delegasi tidak bisa dihapus.</>
    : diff ? (diff.changed.length ? <>{diff.changed.length} data profil {klub} diperbarui.</> : <>Tidak ada data yang berubah.</>) : <>Profil {klub} diperbarui.</>;

  return (
    <div className={`rounded-lg border bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${cr.type === "athlete_delete" && pending ? "border-red-200" : "border-slate-200"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {index ? <span className="text-[12px] tabular-nums text-slate-400">{index}.</span> : null}
          <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset ${TYPE_STYLE[cr.type] ?? "bg-slate-50 text-slate-600 ring-slate-200"}`}>{CR_TYPES[cr.type] ?? cr.type}</span>
          <span className="min-w-0 truncate text-[14px] font-medium text-slate-900">
            {cr.type === "klub_update" ? klub : targetName ?? String(flat.name ?? "")}
            {current?.memberNo ? <span className="ml-1.5 text-[12px] font-normal text-slate-400">{current.memberNo}</span> : null}
          </span>
        </div>
        <Badge tone={TONE[cr.status]}>{CR_STATUS[cr.status]}</Badge>
      </div>
      <p className="mt-1 text-[12.5px] text-slate-500">
        {cr.type === "klub_update" ? "Diajukan akun klub" : <>Klub <span className="font-medium text-slate-700">{klub}</span></>}
        {cr.klub?.region ? <> · {cr.klub.region}</> : null}
        {pending ? <> · Peninjau: <span className="font-medium text-slate-700">Pengcab {cr.klub?.region ?? "wilayah"} atau Pengprov</span></> : null}
      </p>

      {diff ? (
        diff.changed.length ? (
          <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50 text-left text-[11.5px] text-slate-500">
                <tr><th className="px-3 py-1.5 font-medium">Data</th><th className="px-3 py-1.5 font-medium">Sebelum</th><th className="w-6" /><th className="px-3 py-1.5 font-medium">Sesudah</th></tr>
              </thead>
              <tbody>
                {diff.changed.map(({ key, before, after }) => (
                  <tr key={key} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-slate-500">{label(key)}</td>
                    <td className="px-3 py-1.5 text-slate-500 line-through decoration-slate-300"><Value k={key} v={before} at={cr.created_at} muted /></td>
                    <td className="text-slate-300"><ArrowRight className="h-3.5 w-3.5" /></td>
                    <td className="px-3 py-1.5 font-semibold text-slate-900"><Value k={key} v={after} at={cr.created_at} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {diff.same ? <p className="border-t border-slate-100 bg-slate-50/60 px-3 py-1 text-[11.5px] text-slate-400">{diff.same} data lain tidak berubah.</p> : null}
          </div>
        ) : <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-500">Isi pengajuan sama dengan data saat ini; tidak ada yang berubah.</p>
      ) : fields.length ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] sm:grid-cols-4">
          {fields.map(([k, v]) => (
            <div key={k}><dt className="text-[11.5px] text-slate-400">{label(k)}</dt><dd className="font-medium text-slate-800"><Value k={k} v={v} at={cr.created_at} /></dd></div>
          ))}
        </dl>
      ) : null}
      {cr.type === "athlete_delete" && current?.className ? <p className="mt-2 text-[12.5px] text-slate-500">Kelas saat ini {current.className}.</p> : null}

      {clsCheck && clsCheck.status !== "ok" ? <p className={`mt-3 rounded-md px-3 py-2 text-[13px] ${clsCheck.status === "invalid" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{clsCheck.status === "invalid" ? "Kelas tidak sesuai usia saat diajukan: " : "Perhatian: "}{clsCheck.message}</p> : null}
      {cr.note ? <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan pengaju: {cr.note}</p> : null}
      {cr.review_note ? <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Catatan peninjau: {cr.review_note}</p> : null}
      {effect ? (
        <p className={`mt-3 flex items-start gap-1.5 text-[12.5px] ${cr.type === "athlete_delete" ? "text-red-700" : "text-slate-600"}`}>
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span><span className="font-semibold">Jika disetujui:</span> {effect}</span>
        </p>
      ) : null}

      {history && history.length > 1 ? (
        <details className="mt-3 rounded-md border border-slate-100 bg-slate-50/60 px-3 py-2">
          <summary className="cursor-pointer select-none text-[12px] font-semibold text-slate-600">Pelacakan ({history.length} langkah)</summary>
          <div className="pt-2"><StatusTimeline events={history} labels={CR_TONES} current={cr.status} compact /></div>
        </details>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
        <span>Diajukan {fmtDateTime(cr.created_at)}{cr.reviewed_at ? ` · ditinjau ${fmtDateTime(cr.reviewed_at)}` : ""}</span>
        {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
      </div>
    </div>
  );
}
