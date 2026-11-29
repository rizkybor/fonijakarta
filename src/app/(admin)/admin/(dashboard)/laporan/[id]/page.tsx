import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { requireRole, hasPermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FileLink from "@/components/admin/FileLink";
import ActionButton from "@/components/admin/ActionButton";
import ReportReviewBox from "@/components/admin/ReportReviewBox";
import { Badge, ButtonLink, Notice, Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { REPORT_METRICS, REPORT_SECTIONS, REPORT_STATUS, REPORT_TYPES, TARGET_LABEL, type ReportRow } from "@/lib/validations/laporan";
import { deleteReport } from "../actions";
import { fmtDate, fmtDateTime } from "@/lib/datetime";
import AuditTrail from "@/components/admin/AuditTrail";
import StatusTimeline from "@/components/admin/StatusTimeline";
import { fetchStatusHistory } from "@/lib/audit";

export const metadata: Metadata = { title: "Detail Laporan" };

export default async function LaporanDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string; saved?: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { id } = await params;
  const { sent, saved } = await searchParams;
  const supabase = await createServerSupabase();
  const [{ data }, history] = await Promise.all([
    supabase.from("reports").select("*, klub(name), report_files(id, path, name, size, mime)").eq("id", id).maybeSingle(),
    fetchStatusHistory("reports", [id]),
  ]);
  if (!data) notFound();
  const r = data as unknown as ReportRow;
  const isOwner = r.submitted_by === session.userId;
  const isProv = session.role === "superadmin" || session.role === "admin";
  const isReviewer = !isOwner && hasPermission(session, "laporan.review") && (isProv || (session.role === "cabang" && r.target_level === "cabang" && r.region === session.region));
  const pusatSelf = isOwner && r.target_level === "pusat" && isProv;
  const canEdit = isOwner && r.status !== "reviewed";
  const fmt = (iso: string) => fmtDate(iso, "long");
  const st = REPORT_STATUS[r.status];
  const from = r.submitter_role === "klub" ? r.klub?.name ?? "klub" : r.submitter_role === "cabang" ? `Pengurus Cabang ${r.region}` : "Pengurus Provinsi DKI Jakarta";
  const metrics = REPORT_METRICS.filter((m) => r.metrics?.[m.key] !== undefined);

  return (
    <>
      <PageHeader
        title={r.title}
        description={`${REPORT_TYPES[r.type]?.label} · ${fmt(r.period_start)} – ${fmt(r.period_end)} · dari ${from} · ke ${TARGET_LABEL[r.target_level]}${r.target_level === "cabang" ? ` ${r.region}` : ""}`}
        actions={canEdit ? (
          <>
            <ButtonLink href={`/admin/laporan/${r.id}/ubah`} variant="secondary"><Pencil className="h-4 w-4" /> {r.status === "revision" ? "Perbaiki & kirim ulang" : "Ubah"}</ButtonLink>
            {r.status !== "submitted" ? <ActionButton action={deleteReport.bind(null, r.id)} title="Hapus laporan?" confirm="Laporan dan lampirannya dihapus." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton> : null}
          </>
        ) : undefined}
      />
      {sent ? <div className="mb-4"><Notice tone="success">{r.target_level === "pusat" ? "Laporan tersimpan dengan status Terkirim. Serahkan ke Pengurus Pusat lalu tandai di bawah." : "Laporan terkirim. Penerima sudah mendapat notifikasi."}</Notice></div> : null}
      {saved ? <div className="mb-4"><Notice tone="neutral">Draf tersimpan. Belum terlihat oleh penerima.</Notice></div> : null}
      {r.status === "revision" && isOwner ? <div className="mb-4"><Notice tone="warning"><span className="font-semibold">Perlu perbaikan.</span> {r.review_note} <Link href={`/admin/laporan/${r.id}/ubah`} className="font-semibold underline underline-offset-2">Perbaiki sekarang</Link></Notice></div> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel><PanelHeader title="Ringkasan" /><PanelBody><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-800">{r.summary}</p></PanelBody></Panel>
          {REPORT_SECTIONS.filter((s) => r.sections?.[s.key]).map((s) => (
            <Panel key={s.key}><PanelHeader title={s.label} /><PanelBody><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-800">{r.sections[s.key]}</p></PanelBody></Panel>
          ))}
          <Panel>
            <PanelHeader title={`Lampiran (${r.report_files?.length ?? 0})`} />
            {r.report_files?.length ? <ul className="divide-y divide-slate-100 p-1">{r.report_files.map((f) => <li key={f.id}><FileLink path={f.path} name={f.name} size={f.size} /></li>)}</ul> : <PanelBody><p className="text-[13px] text-slate-400">Tidak ada lampiran.</p></PanelBody>}
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Status" />
            <PanelBody className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between"><span className="text-slate-500">Status</span><Badge tone={st.tone}>{st.label}</Badge></div>
              {r.submitted_at ? <div className="flex items-center justify-between"><span className="text-slate-500">Dikirim</span><span className="font-medium text-slate-800">{fmtDateTime(r.submitted_at)}</span></div> : null}
              {r.reviewed_at ? <div className="flex items-center justify-between"><span className="text-slate-500">{r.target_level === "pusat" ? "Diserahkan" : "Ditinjau"}</span><span className="font-medium text-slate-800">{fmtDateTime(r.reviewed_at)}</span></div> : null}
              {r.review_note && r.status !== "submitted" ? <div className="rounded-md bg-slate-50 px-3 py-2 text-slate-700"><span className="block text-[11.5px] text-slate-400">Catatan</span>{r.review_note}</div> : null}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Pelacakan" description="Riwayat status laporan ini." />
            <PanelBody><StatusTimeline events={history} labels={REPORT_STATUS} current={r.status} /></PanelBody>
          </Panel>
          <AuditTrail row={r} extra={[...(r.submitted_at ? [{ label: "Dikirim", at: r.submitted_at, by: r.submitted_by }] : []), ...(r.reviewed_at ? [{ label: r.status === "reviewed" ? "Diterima" : "Ditinjau", at: r.reviewed_at, by: r.reviewed_by }] : [])]} />
          {metrics.length ? (
            <Panel><PanelHeader title="Angka ringkas" /><PanelBody><dl className="grid grid-cols-2 gap-3">{metrics.map((m) => <div key={m.key}><dt className="text-[11.5px] text-slate-400">{m.label}</dt><dd className="font-display text-[20px] text-foni-navy">{m.unit === "Rp" ? `Rp ${Number(r.metrics[m.key]).toLocaleString("id-ID")}` : Number(r.metrics[m.key]).toLocaleString("id-ID")}</dd></div>)}</dl></PanelBody></Panel>
          ) : null}
          {(isReviewer || pusatSelf) && r.status === "submitted" ? <ReportReviewBox id={r.id} pusat={pusatSelf} /> : null}
        </div>
      </div>
    </>
  );
}
