import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil, Trash2, AlertTriangle } from "lucide-react";
import { requireAdmin, hasPermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FileLink from "@/components/admin/FileLink";
import ReviewBox from "@/components/admin/ReviewBox";
import ActionButton from "@/components/admin/ActionButton";
import { Badge, ButtonLink, Notice, Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { EXTRA_FIELDS, PRIORITIES, SUBMISSION_STATUS, SUBMISSION_TYPES, type SubmissionRow } from "@/lib/validations/submission";
import { deleteSubmission } from "../actions";
import { fmtDate, fmtDateTime } from "@/lib/datetime";
import AuditTrail from "@/components/admin/AuditTrail";
import StatusTimeline from "@/components/admin/StatusTimeline";
import { fetchStatusHistory } from "@/lib/audit";

export const metadata: Metadata = { title: "Detail Pengajuan" };

export default async function SubmissionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const session = await requireAdmin();
  const { id } = await params;
  const { sent } = await searchParams;
  const supabase = await createServerSupabase();
  const [{ data }, history] = await Promise.all([
    supabase.from("submissions").select("*, klub(name), submission_files(id, path, name, size, mime)").eq("id", id).maybeSingle(),
    fetchStatusHistory("submissions", [id]),
  ]);
  if (!data) notFound();
  const s = data as unknown as SubmissionRow;

  const isOwner = s.submitted_by === session.userId;
  const isReviewer = !isOwner && hasPermission(session, "pengajuan.review") && (session.role === "superadmin" || session.role === "admin" || (session.role === "cabang" && s.target_level === "cabang" && s.region === session.region));
  const canEdit = isOwner && (s.status === "pending" || s.status === "revision");
  const fmt = (iso: string) => fmtDateTime(iso);
  const st = SUBMISSION_STATUS[s.status];
  const fields = EXTRA_FIELDS[s.type].filter((f) => s.data?.[f.name] !== undefined && s.data?.[f.name] !== "");

  return (
    <>
      <PageHeader
        title={s.title}
        description={`${SUBMISSION_TYPES[s.type]?.label} · dari ${s.submitter_role === "klub" ? s.klub?.name ?? "klub" : `Cabang ${s.region}`} · ke ${s.target_level === "cabang" ? `Cabang ${s.region}` : "Pengurus Provinsi"}`}
        actions={canEdit ? (
          <>
            <ButtonLink href={`/admin/pengajuan/${s.id}/ubah`} variant="secondary"><Pencil className="h-4 w-4" /> {s.status === "revision" ? "Perbaiki & ajukan ulang" : "Ubah"}</ButtonLink>
            <ActionButton action={deleteSubmission.bind(null, s.id)} title="Batalkan pengajuan?" confirm="Pengajuan dan lampirannya dihapus. Tidak bisa dibatalkan." confirmLabel="Ya, batalkan" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Batalkan</ActionButton>
          </>
        ) : undefined}
      />
      {sent ? <div className="mb-4"><Notice tone="success">Pengajuan terkirim. Peninjau sudah mendapat notifikasi.</Notice></div> : null}
      {s.status === "revision" && isOwner ? <div className="mb-4"><Notice tone="warning"><span className="font-semibold">Perlu perbaikan.</span> {s.review_note} <Link href={`/admin/pengajuan/${s.id}/ubah`} className="font-semibold underline underline-offset-2">Perbaiki sekarang</Link></Notice></div> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel>
            <PanelHeader title="Uraian" />
            <PanelBody><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-800">{s.description}</p></PanelBody>
          </Panel>
          {fields.length ? (
            <Panel>
              <PanelHeader title={`Detail ${SUBMISSION_TYPES[s.type]?.label.toLowerCase()}`} />
              <PanelBody>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                  {fields.map((f) => (
                    <div key={f.name}><dt className="text-[11.5px] text-slate-400">{f.label}</dt><dd className="whitespace-pre-wrap text-[13.5px] font-medium text-slate-800">{f.type === "number" && f.name === "budget" ? `Rp ${Number(s.data[f.name]).toLocaleString("id-ID")}` : String(s.data[f.name])}</dd></div>
                  ))}
                </dl>
              </PanelBody>
            </Panel>
          ) : null}
          <Panel>
            <PanelHeader title={`Lampiran (${s.submission_files?.length ?? 0})`} />
            {s.submission_files?.length ? (
              <ul className="divide-y divide-slate-100 p-1">{s.submission_files.map((f) => <li key={f.id}><FileLink path={f.path} name={f.name} size={f.size} /></li>)}</ul>
            ) : <PanelBody><p className="text-[13px] text-slate-400">Tidak ada lampiran.</p></PanelBody>}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Status" />
            <PanelBody className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between"><span className="text-slate-500">Status</span><Badge tone={st.tone}>{st.label}</Badge></div>
              <div className="flex items-center justify-between"><span className="text-slate-500">Prioritas</span><span className="inline-flex items-center gap-1 font-medium text-slate-800">{s.priority === "urgent" ? <AlertTriangle className="h-3.5 w-3.5 text-foni-orange" /> : null}{PRIORITIES[s.priority]}</span></div>
              {s.due_date ? <div className="flex items-center justify-between"><span className="text-slate-500">Dibutuhkan sebelum</span><span className="font-medium text-slate-800">{fmtDate(s.due_date)}</span></div> : null}
              <div className="flex items-center justify-between"><span className="text-slate-500">Diajukan</span><span className="font-medium text-slate-800">{fmt(s.submitted_at)}</span></div>
              {s.reviewed_at ? <div className="flex items-center justify-between"><span className="text-slate-500">Ditinjau</span><span className="font-medium text-slate-800">{fmt(s.reviewed_at)}</span></div> : null}
              {s.review_note && s.status !== "pending" ? <div className="rounded-md bg-slate-50 px-3 py-2 text-slate-700"><span className="block text-[11.5px] text-slate-400">Catatan peninjau</span>{s.review_note}</div> : null}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Pelacakan" description="Riwayat status pengajuan ini." />
            <PanelBody><StatusTimeline events={history} labels={SUBMISSION_STATUS} current={s.status} /></PanelBody>
          </Panel>
          <AuditTrail row={s} extra={[{ label: "Diajukan", at: s.submitted_at, by: s.submitted_by }, ...(s.reviewed_at ? [{ label: s.status === "approved" ? "Disetujui" : s.status === "rejected" ? "Ditolak" : "Ditinjau", at: s.reviewed_at, by: s.reviewed_by }] : [])]} />
          {isReviewer && s.status === "pending" ? <ReviewBox id={s.id} /> : null}
          {isReviewer && s.status !== "pending" ? <Notice tone="neutral">Pengajuan ini sudah diputus.</Notice> : null}
        </div>
      </div>
    </>
  );
}
