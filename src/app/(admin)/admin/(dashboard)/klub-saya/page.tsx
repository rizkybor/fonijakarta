import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink, Trash2, X, Inbox, IdCard, CalendarDays, UserPlus, Trophy } from "lucide-react";
import { requireRole, hasPermission } from "@/lib/auth/admin";
import EventThumb from "@/components/admin/EventThumb";
import { ActionPanel } from "@/components/admin/DashboardPanels";
import { fetchKlubHome, type ActionItem } from "@/lib/dashboard";
import { fmtDate } from "@/lib/datetime";
import { todayJakarta } from "@/lib/events";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AnnouncementBanner from "@/components/admin/AnnouncementBanner";
import Avatar from "@/components/Avatar";
import KlubLegalDocs from "@/components/admin/KlubLegalDocs";
import { fetchLegalDocs } from "@/lib/klubLegalServer";
import { AgeCell, ClassAgeNotice, checkClass, fetchBirthDates } from "@/components/admin/ClassAge";
import FidiLink from "@/components/admin/FidiLink";
import { fetchFidiMissing } from "@/lib/fidi";
import { fetchKlubMissing, klubIncompleteMsg } from "@/lib/klubProfile";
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
import AthleteIds from "@/components/admin/AthleteIds";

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
  const [births, fidiGaps, klubGaps] = await Promise.all([fetchBirthDates(supabase, athletes.map((a) => a.id)), fetchFidiMissing(supabase, athletes), fetchKlubMissing(supabase, klubId)]);
  const checks = new Map(athletes.map((a) => [a.id, checkClass(a.class, births.get(a.id))]));
  const requests = ((requestsData ?? []) as ChangeRequestRow[]).map((r) => ({ ...r, klub: klub ? { name: klub.name, region: klub.region } : null }));
  const [events, current] = await Promise.all([
    fetchStatusHistory("change_requests", requests.map((c) => c.id)),
    fetchCurrentData(supabase, requests.filter((r) => r.status === "pending")),
  ]);
  const pendingTargets = new Set(requests.filter((r) => r.status === "pending").map((r) => r.target_id).filter(Boolean));

  const legalDocs = klub ? await fetchLegalDocs(supabase, klub.id) : null;
  if (!klub) return <PageHeader title="Klub saya" description="Akun ini belum terhubung ke klub. Hubungi pengurus cabang." />;
  const canRegister = hasPermission(session, "events.register");
  const home = canRegister ? await fetchKlubHome(supabase, session, Boolean(klub.registered)) : null;
  const since = Date.parse(`${todayJakarta()}T00:00:00+07:00`) - 30 * 86_400_000;
  const invalidCount = [...checks.values()].filter((c) => c?.status === "invalid").length;
  const soonCount = [...checks.values()].filter((c) => c?.status === "soon").length;
  const actions: ActionItem[] = [
    { label: "Atlet tidak sesuai kelas usianya", count: invalidCount, href: "#atlet", tone: "danger", hint: "Ajukan ubah kelas" },
    { label: "Atlet segera harus naik kelas", count: soonCount, href: "#atlet", tone: "info", hint: "Dalam 60 hari ke depan" },
    { label: "Pengajuan ditolak (30 hari terakhir)", count: requests.filter((r) => r.status === "rejected" && r.reviewed_at && Date.parse(r.reviewed_at) > since).length, href: "#pengajuan", tone: "warning", hint: "Lihat alasan penolakan" },
    { label: "Pengajuan menunggu persetujuan", count: requests.filter((r) => r.status === "pending").length, href: "#pengajuan", tone: "info", hint: `Ditinjau Pengcab ${klub.region}` },
    ...(home ? [
      { label: "Pendaftaran event ditolak panitia", count: home.rejected, href: "/admin/daftar-event", tone: "warning" as const, hint: "Lihat alasan & daftarkan ulang bila perlu" },
      { label: "Pendaftaran event menunggu konfirmasi", count: home.pending, href: "/admin/daftar-event", tone: "info" as const },
    ] : []),
  ];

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
      {klubGaps.length ? <div className="mb-4"><Notice tone="warning">{klubIncompleteMsg(klubGaps, "klub")} <Link href="/admin/klub-saya/ubah" className="font-semibold underline">Ajukan perubahan profil klub</Link>.</Notice></div> : null}
      <AnnouncementBanner />
      <ActionPanel items={actions} />
      {home ? (
        <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Panel className="xl:col-span-2">
            <PanelHeader title="Event yang bisa diikuti" description="Event yang sedang membuka pendaftaran." actions={<ButtonLink href="/admin/daftar-event" size="sm" variant="secondary">Semua</ButtonLink>} />
            {home.open.length === 0 ? (
              <EmptyState icon={<CalendarDays />} title="Belum ada event yang membuka pendaftaran" description="Event yang membuka pendaftaran akan tampil di sini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {home.open.map((e) => (
                  <li key={e.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <EventThumb src={e.image} alt={`Poster ${e.title}`} width={40} />
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-slate-900">{e.title}</div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-slate-500">
                          <span>{e.date ?? e.startsAt ?? "–"}</span>
                          {e.deadline ? <span>Daftar s.d. {fmtDate(e.deadline)}</span> : null}
                          {e.registered ? <span className="font-medium text-emerald-700">{e.registered} atlet terdaftar</span> : null}
                          {e.pending ? <span className="font-medium text-amber-600">{e.pending} menunggu konfirmasi</span> : null}
                          {e.rejected ? <span className="font-medium text-red-600">{e.rejected} ditolak</span> : null}
                        </div>
                      </div>
                    </div>
                    {e.closed ? <Badge tone="neutral">{e.closed}</Badge> : <ButtonLink href={`/admin/daftar-event/${e.id}`} size="sm"><UserPlus className="h-3.5 w-3.5" /> Daftarkan atlet</ButtonLink>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel className="self-start">
            <PanelHeader title="Hasil terakhir" description={home.latest ? `${home.latest.title}${home.latest.date ? ` · ${home.latest.date}` : ""}` : undefined} />
            {home.latest ? (
              <ul className="divide-y divide-slate-100">
                {home.latest.rows.slice(0, 8).map((r, i) => (
                  <li key={i} className="flex items-center gap-2.5 px-4 py-2 text-[13px]">
                    <span className={`w-8 text-right font-display tabular-nums ${r.rank && r.rank <= 3 ? "text-foni-orange" : "text-slate-400"}`}>{r.rank ? `#${r.rank}` : (r.status ?? "").toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate"><span className="font-medium text-slate-800">{r.name}</span> <span className="text-slate-400">· {r.class ?? "–"}</span></span>
                    {r.time ? <span className="tabular-nums text-slate-500">{r.time}</span> : null}
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={<Trophy />} title="Belum ada hasil" description="Hasil atlet klub tampil setelah panitia menerbitkan hasil event." />}
          </Panel>
        </div>
      ) : null}

      {legalDocs !== null ? (
        <Panel className="mb-6">
          <PanelHeader title={`Dokumen legalitas (${legalDocs.length})`} description="Diunggah oleh Pengurus Cabang atau Pengurus Provinsi. Akun klub hanya dapat melihat." />
          <KlubLegalDocs klubId={klub.id} docs={legalDocs} canManage={false} />
        </Panel>
      ) : null}

      <Panel id="atlet" className="mb-6">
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
                <RowLink key={a.id} href={`/admin/atlet/${a.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td>
                    <span className="flex items-center gap-2.5">
                      <Avatar src={a.photo} alt="" size={32} className="rounded-lg" />
                      <span className="min-w-0">
                        <span className="block font-medium text-slate-900">{a.name}{pendingTargets.has(a.id) ? <Badge tone="warning" className="ml-2">ada pengajuan</Badge> : null}</span>
                        <AthleteIds fidi={a.member_no} iof={a.iof_id} />
                      </span>
                    </span>
                  </Td>
                  <Td>{a.gender}</Td>
                  <Td>{a.class}</Td>
                  <Td><AgeCell check={checks.get(a.id) ?? null} /></Td>
                  {systems.map((sys) => <Td key={sys.id} align="right" className="hidden sm:table-cell tabular-nums">{pointsBySystem(a.athlete_points)[sys.id] || "–"}</Td>)}
                  <Td align="right">
                    <div className="flex items-center justify-end gap-0.5">
                      <FidiLink href={`/admin/atlet/${a.id}/kartu`} missing={fidiGaps.get(a.id) ?? []} className={buttonClass("ghost", "sm")} title="Unduh FIDI, FONI DKI Identity (PDF)"><IdCard className="h-3.5 w-3.5" /> FIDI</FidiLink>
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

      <h2 id="pengajuan" className="mb-3 scroll-mt-20 text-[15px] font-semibold text-slate-900">Riwayat pengajuan</h2>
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
