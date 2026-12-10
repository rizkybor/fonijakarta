import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink, Trash2, X, Inbox, ArrowUpRight, IdCard } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AnnouncementBanner from "@/components/admin/AnnouncementBanner";
import Avatar from "@/components/Avatar";
import KlubLegalDocs from "@/components/admin/KlubLegalDocs";
import { fetchLegalDocs } from "@/lib/klubLegalServer";
import { AgeCell, ClassAgeNotice, checkClass, fetchBirthDates } from "@/components/admin/ClassAge";
import ActionButton from "@/components/admin/ActionButton";
import RowLink from "@/components/admin/RowLink";
import RequestCard from "@/components/admin/RequestCard";
import { fetchStatusHistory } from "@/lib/audit";
import { fetchCurrentData } from "@/lib/changeRequestView";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import type { AthleteRow, KlubRow } from "@/lib/validations/klub";
import { ATHLETE_WITH_POINTS, fetchActivePointSystems, pointsBySystem, withPointsFallback } from "@/lib/points";
import type { ChangeRequestRow } from "@/lib/validations/changeRequest";
import { cancelRequest, submitAthleteDelete } from "./actions";

export const metadata: Metadata = { title: "Klub Saya" };

export default async function KlubSayaPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const session = await requireRole("klub");
  const { submitted } = await searchParams;
  const klubId = session.klubId!;

  const supabase = await createServerSupabase();
  const [{ data: klubData }, athletesData, { data: requestsData }, systems] = await Promise.all([
    supabase.from("klub").select("*").eq("id", klubId).maybeSingle(),
    withPointsFallback(
      () => supabase.from("athletes").select(ATHLETE_WITH_POINTS).eq("klub_id", klubId).order("name"),
      () => supabase.from("athletes").select("*").eq("klub_id", klubId).order("name"),
    ),
    supabase.from("change_requests").select("*").eq("klub_id", klubId).order("created_at", { ascending: false }).limit(30),
    fetchActivePointSystems(supabase),
  ]);
  const klub = klubData as KlubRow | null;
  const athletes = (athletesData ?? []) as AthleteRow[];
  const births = await fetchBirthDates(supabase, athletes.map((a) => a.id));
  const checks = new Map(athletes.map((a) => [a.id, checkClass(a.class, births.get(a.id))]));
  const requests = ((requestsData ?? []) as ChangeRequestRow[]).map((r) => ({ ...r, klub: klub ? { name: klub.name, region: klub.region } : null }));
  const [events, current] = await Promise.all([
    fetchStatusHistory("change_requests", requests.map((c) => c.id)),
    fetchCurrentData(supabase, requests.filter((r) => r.status === "pending")),
  ]);
  const pendingTargets = new Set(requests.filter((r) => r.status === "pending").map((r) => r.target_id).filter(Boolean));

  const legalDocs = klub ? await fetchLegalDocs(supabase, klub.id) : null;
  if (!klub) return <PageHeader title="Klub saya" description="Akun ini belum terhubung ke klub. Hubungi pengurus cabang." />;

  return (
    <>
      <PageHeader
        title={klub.name}
        description={`${klub.region} · ${klub.registered ? "Terdaftar resmi" : "Belum terdaftar"}. Setiap perubahan ditinjau pengurus cabang sebelum tampil.`}
        actions={
          <>
            <ButtonLink href={`/keanggotaan/${klub.id}`} target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat</ButtonLink>
            <ButtonLink href="/admin/klub-saya/ubah" variant="secondary"><Pencil className="h-4 w-4" /> Ubah profil klub</ButtonLink>
            <ButtonLink href="/admin/klub-saya/atlet/new"><Plus className="h-4 w-4" /> Ajukan atlet baru</ButtonLink>
          </>
        }
      />
      {submitted ? <div className="mb-4"><Notice tone="success">Pengajuan terkirim dan menunggu persetujuan pengurus cabang.</Notice></div> : null}
      <AnnouncementBanner />

      {legalDocs !== null ? (
        <Panel className="mb-6">
          <PanelHeader title={`Dokumen legalitas (${legalDocs.length})`} description="Diunggah oleh Pengurus Cabang atau Pengurus Provinsi. Akun klub hanya dapat melihat." />
          <KlubLegalDocs klubId={klub.id} docs={legalDocs} canManage={false} />
        </Panel>
      ) : null}

      <Panel className="mb-6">
        <PanelHeader title={`Atlet (${athletes.length})`} actions={athletes.length ? <>
          <ButtonLink href={`/admin/atlet/kartu?klub=${klubId}&mode=zip`} size="sm" variant="secondary" target="_blank" title="ZIP berisi PDF FIDI per atlet"><IdCard className="h-3.5 w-3.5" /> FIDI semua ({athletes.length})</ButtonLink>
          <ButtonLink href={`/admin/atlet/kartu?klub=${klubId}&mode=pdf`} size="sm" variant="ghost" target="_blank" title="Satu PDF gabungan untuk dicetak">Cetak 1 PDF</ButtonLink>
        </> : undefined} />
        <ClassAgeNotice who="klub" rows={athletes.map((a) => ({ name: a.name, class: a.class, check: checks.get(a.id) ?? null }))} />
          <TableWrap>
          <Table className="min-w-[560px]">
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Nama</Th>
                <Th>L/P</Th>
                <Th>Kelas</Th>
                <Th>Usia</Th>
                {systems.map((sys) => <Th key={sys.id} align="right" className="hidden sm:table-cell">{sys.name}</Th>)}
                <Th />
              </tr>
            </thead>
            <tbody>
              {athletes.length === 0 ? (
                <tr><td colSpan={6 + systems.length}><EmptyState icon={<Inbox />} title="Belum ada atlet" description="Ajukan atlet pertama klub Anda; tampil setelah disetujui cabang." action={<ButtonLink href="/admin/klub-saya/atlet/new" size="sm">Ajukan atlet baru</ButtonLink>} /></td></tr>
              ) : athletes.map((a, i) => (
                <RowLink key={a.id} href={`/admin/klub-saya/atlet/${a.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td>
                    <Avatar src={a.photo} alt="" size={32} className="mr-2.5 rounded-lg align-middle" />
                    <span className="font-medium text-slate-900">{a.name}</span>
                    {pendingTargets.has(a.id) ? <Badge tone="warning" className="ml-2">ada pengajuan</Badge> : null}
                  </Td>
                  <Td>{a.gender}</Td>
                  <Td>{a.class}</Td>
                  <Td><AgeCell check={checks.get(a.id) ?? null} /></Td>
                  {systems.map((sys) => <Td key={sys.id} align="right" className="hidden sm:table-cell tabular-nums">{pointsBySystem(a.athlete_points)[sys.id] || "–"}</Td>)}
                  <Td align="right">
                    <div className="flex items-center justify-end gap-0.5">
                      <a href={`/admin/atlet/${a.id}/kartu`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")} title="Unduh FIDI, FONI DKI Identity (PDF)"><IdCard className="h-3.5 w-3.5" /> FIDI</a>
                      <Link href={`/admin/atlet/${a.id}`} className={buttonClass("ghost", "sm")} title="Detail atlet"><ArrowUpRight className="h-3.5 w-3.5" /> Detail</Link>
                      <Link href={`/admin/klub-saya/atlet/${a.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ajukan ubah" aria-label="Ajukan ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                      <ActionButton action={submitAthleteDelete.bind(null, a.id)} title="Ajukan penghapusan?" confirm={`Atlet ${a.name} dihapus setelah disetujui pengurus cabang. Nomor FiDi-nya hangus dan tidak dipakai lagi. Untuk atlet yang berhenti atau pindah, cukup ubah statusnya menjadi Nonaktif. Atlet yang sudah pernah ikut event tidak bisa dihapus.`} confirmLabel="Ajukan" variant="danger">
                        <Trash2 className="h-3.5 w-3.5" /> Ajukan hapus
                      </ActionButton>
                    </div>
                  </Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Riwayat pengajuan</h2>
      {requests.length === 0 ? (
        <Panel><EmptyState icon={<Inbox />} title="Belum ada pengajuan" description="Riwayat pengajuan perubahan klub dan atlet akan tampil di sini." /></Panel>
      ) : (
        <div className="space-y-3">
          {requests.map((cr, i) => (
            <RequestCard
              key={cr.id}
              cr={cr}
              index={i + 1}
              history={events.filter((e) => e.entity_id === cr.id)}
              current={current.get(cr.id)}
              actions={cr.status === "pending" ? (
                <ActionButton action={cancelRequest.bind(null, cr.id)} title="Batalkan pengajuan?" confirm="Pengajuan dihapus dan tidak akan ditinjau." confirmLabel="Ya, batalkan"><X className="h-3.5 w-3.5" /> Batalkan</ActionButton>
              ) : null}
            />
          ))}
        </div>
      )}
    </>
  );
}
