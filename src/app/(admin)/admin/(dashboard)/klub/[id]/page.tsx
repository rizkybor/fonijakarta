import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus, Pencil, Inbox, IdCard, Lock, BadgeCheck } from "lucide-react";
import { regionScope, assertRegion, requirePermission, canManageRow } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ExportButtons from "@/components/admin/ExportButtons";
import Avatar from "@/components/Avatar";
import { AgeCell, ClassAgeNotice, checkClass, fetchBirthDates } from "@/components/admin/ClassAge";
import FidiLink from "@/components/admin/FidiLink";
import { fetchFidiMissing } from "@/lib/fidi";
import { klubMissing, klubIncompleteMsg, type KlubProfileFields } from "@/lib/klubProfile";
import SavedNotice from "@/components/admin/SavedNotice";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import KlubForm from "@/components/admin/KlubForm";
import { ButtonLink, EmptyState, IndexTd, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import type { AthleteRow, KlubRow } from "@/lib/validations/klub";
import { SDM_ROLES } from "@/lib/validations/sdm";
import { ATHLETE_WITH_POINTS, fetchActivePointSystems, pointsBySystem, withPointsFallback } from "@/lib/points";
import { addLegalDoc, deleteAthlete, deleteLegalDoc, setAthleteClass, updateKlub } from "../actions";
import KlubLegalDocs from "@/components/admin/KlubLegalDocs";
import { fetchLegalDocs } from "@/lib/klubLegalServer";
import ActionButton from "@/components/admin/ActionButton";
import AuditTrail from "@/components/admin/AuditTrail";
import ReadOnlyNotice from "@/components/admin/ReadOnlyNotice";
import AthleteIds from "@/components/admin/AthleteIds";
import { KlubAchievementSummary } from "@/components/admin/KlubAchievements";
import { computeAchievements, type Achievement, type EventResult } from "@/lib/achievements";

const FIDI_DELETE_NOTE = "Nomor FiDi atlet ini hangus dan tidak dipakai lagi. Untuk atlet yang berhenti atau pindah, ubah statusnya menjadi Nonaktif. Atlet yang sudah pernah ikut event tidak bisa dihapus.";

export const metadata: Metadata = { title: "Ubah Klub" };

export default async function EditKlubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requirePermission("klub.manage");
  const scope = regionScope(session);
  const { id } = await params;
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const [{ data: klubData }, athletesData, systems, { data: privData }, sdmRes] = await Promise.all([
    supabase.from("klub").select("*").eq("id", id).maybeSingle(),
    withPointsFallback(
      () => supabase.from("athletes").select(ATHLETE_WITH_POINTS).eq("klub_id", id).order("name"),
      () => supabase.from("athletes").select("*").eq("klub_id", id).order("name"),
    ),
    fetchActivePointSystems(supabase),
    supabase.from("klub_private").select("chair_phone, secretary_phone, treasurer_phone").eq("klub_id", id).maybeSingle(),
    supabase.from("sdm_tersertifikasi").select("id, name, role, region, phone, certified").eq("klub_id", id).order("name"),
  ]);
  const clubSdm = (sdmRes.error ? [] : sdmRes.data ?? []) as { id: string; name: string; role: string; region: string; phone: string; certified?: boolean }[];
  if (!klubData) notFound();
  const klub = klubData as KlubRow;
  assertRegion(session, klub.region);
  const athletes = (athletesData ?? []) as AthleteRow[];
  const [births, fidiGaps] = await Promise.all([fetchBirthDates(supabase, athletes.map((a) => a.id)), fetchFidiMissing(supabase, athletes)]);
  const checks = new Map(athletes.map((a) => [a.id, checkClass(a.class, births.get(a.id))]));
  const ownsKlub = canManageRow(session, klub.created_by);
  const klubGaps = klubMissing({ ...klub, ...(privData ?? {}) } as KlubProfileFields);
  const legalDocs = await fetchLegalDocs(supabase, klub.id);

  // Lencana atlet: hasil event seluruh atlet klub (migrasi 7500) + riwayat delegasi
  const ids = athletes.map((a) => a.id);
  const [resRes, delRes] = await Promise.all([
    supabase.rpc("klub_athlete_results", { p_klub_id: klub.id }),
    ids.length
      ? supabase.from("delegation_athletes").select("athlete_id, result_status, result_rank, delegations(starts_at, name)").in("athlete_id", ids)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const achievementsReady = !resRes.error;
  const evBy = new Map<string, EventResult[]>();
  for (const r of (resRes.data ?? []) as (EventResult & { athlete_id: string })[]) evBy.set(r.athlete_id, [...(evBy.get(r.athlete_id) ?? []), r]);
  type DelRow = { athlete_id: string; result_status: string; result_rank: number | null; delegations: { starts_at: string | null; name: string } | null };
  const delBy = new Map<string, DelRow[]>();
  for (const d of (delRes.data ?? []) as unknown as DelRow[]) delBy.set(d.athlete_id, [...(delBy.get(d.athlete_id) ?? []), d]);
  const achievements = new Map<string, Achievement[]>(athletes.map((a) => [a.id, computeAchievements({
    events: evBy.get(a.id) ?? [],
    delegations: (delBy.get(a.id) ?? []).map((d) => ({ starts_at: d.delegations?.starts_at ?? null, result_status: d.result_status, result_rank: d.result_rank, name: d.delegations?.name ?? "" })),
    iofId: a.iof_id,
  })]));
  const canManageLegal = session.role !== "klub";

  return (
    <>
      <PageHeader title={klub.name} description={`${klub.region} · ${klub.registered ? "Terdaftar resmi" : "Belum terdaftar"}`} actions={<ExportButtons params={{ klub: klub.id }} />} />
      <SavedNotice show={Boolean(saved)} />
      {ownsKlub ? null : <ReadOnlyNotice what="Profil klub ini" />}
      {athletes.length && achievementsReady ? <KlubAchievementSummary className="mb-5" athletes={athletes} byAthlete={achievements} /> : null}
      {session.role === "cabang" && klubGaps.length ? <div className="mb-4"><Notice tone="warning">{klubIncompleteMsg(klubGaps, "cabang")} Isi di form klub (Profil &amp; kontak, Susunan pengurus klub).</Notice></div> : null}
      {legalDocs && legalDocs.length === 0 ? <div className="mb-4"><Notice tone="warning"><b>Dokumen legalitas belum diunggah.</b> Unggah di panel Dokumen legalitas di bawah.</Notice></div> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-1">
          <KlubForm action={updateKlub.bind(null, klub.id)} initial={klub} lockedRegion={scope} readOnly={!ownsKlub} privateInitial={privData} />
        </div>

        <Panel className="xl:col-span-2">
          <PanelHeader
            title={`Atlet (${athletes.length})`}
            actions={<>
              {athletes.length ? <ButtonLink href={`/admin/atlet/kartu?klub=${klub.id}&mode=zip`} size="sm" variant="secondary" target="_blank" title="ZIP berisi PDF FIDI per atlet"><IdCard className="h-3.5 w-3.5" /> FIDI semua ({athletes.length})</ButtonLink> : null}
              {athletes.length ? <ButtonLink href={`/admin/atlet/kartu?klub=${klub.id}&mode=pdf`} size="sm" variant="ghost" target="_blank" title="Satu PDF gabungan untuk dicetak">Cetak 1 PDF</ButtonLink> : null}
              <ButtonLink href={`/admin/klub/${klub.id}/atlet/new`} size="sm"><Plus className="h-3.5 w-3.5" /> Tambah atlet</ButtonLink>
            </>}
          />
          <ClassAgeNotice who="pengurus" rows={athletes.map((a) => ({ name: a.name, class: a.class, check: checks.get(a.id) ?? null }))} />
          <TableWrap>
            <Table className="min-w-[520px]">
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
                  <tr><td colSpan={6 + systems.length}><EmptyState icon={<Inbox />} title="Belum ada atlet" description="Tambahkan atlet pertama klub ini." action={<ButtonLink href={`/admin/klub/${klub.id}/atlet/new`} size="sm">Tambah atlet</ButtonLink>} /></td></tr>
                ) : athletes.map((a, i) => (
                  <RowLink key={a.id} href={`/admin/atlet/${a.id}`} className={trClass}>
                    <IndexTd n={i + 1} />
                    <Td><span className="flex items-center gap-2.5"><Avatar src={a.photo} alt="" size={32} className="rounded-lg" /><span className="min-w-0"><span className="block font-medium text-slate-900">{a.name}</span><AthleteIds fidi={a.member_no} iof={a.iof_id} /></span></span></Td>
                    <Td>{a.gender}</Td>
                    <Td>{a.class}</Td>
                  <Td><AgeCell check={checks.get(a.id) ?? null} action={(() => { const c = checks.get(a.id); return c && c.status !== "ok" ? <ActionButton action={setAthleteClass.bind(null, klub.id, a.id, c.suggested)} title={`Ganti kelas ${a.name}?`} confirm={`Kelas ${a.class} diganti menjadi ${c.suggested}. ${c.message}`} confirmLabel={`Ganti ke ${c.suggested}`} variant="secondary">Ganti kelas</ActionButton> : null; })()} /></Td>
                    {systems.map((sys) => <Td key={sys.id} align="right" className="hidden sm:table-cell tabular-nums">{pointsBySystem(a.athlete_points)[sys.id] || "–"}</Td>)}
                    <Td align="right">
                      <div className="flex items-center justify-end gap-0.5">
                        <FidiLink href={`/admin/atlet/${a.id}/kartu`} missing={fidiGaps.get(a.id) ?? []} className={buttonClass("ghost", "sm", "px-2")} title="Unduh FiDi (PDF)"><IdCard className="h-3.5 w-3.5" /></FidiLink>
                        {canManageRow(session, a.created_by) ? <>
                          <Link href={`/admin/klub/${klub.id}/atlet/${a.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah atlet" aria-label="Ubah atlet"><Pencil className="h-3.5 w-3.5" /></Link>
                          <DeleteButton label={a.name} action={deleteAthlete.bind(null, klub.id, a.id)} note={FIDI_DELETE_NOTE} iconOnly />
                        </> : <Link href={`/admin/klub/${klub.id}/atlet/${a.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Dibuat akun lain; hanya bisa dilihat" aria-label="Lihat atlet"><Lock className="h-3.5 w-3.5" /></Link>}
                      </div>
                    </Td>
                  </RowLink>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
        <Panel className="xl:col-span-3">
          <PanelHeader title={`Dokumen legalitas (${legalDocs?.length ?? 0})`} description="Akta, SK, AD/ART atau Surat Keterangan Klub. Serahkan kepada Pengurus Cabang untuk di Diunggah; akun klub hanya dapat melihat." />
          {legalDocs === null ? <div className="p-4"><Notice tone="info">Fitur dokumen legalitas belum aktif. Jalankan migrasi 20261209006400.</Notice></div>
            : <KlubLegalDocs klubId={klub.id} docs={legalDocs} canManage={canManageLegal} addAction={addLegalDoc} deleteAction={deleteLegalDoc} />}
        </Panel>
        <Panel className="xl:col-span-3">
          <PanelHeader
            title={`Tenaga ahli klub (${clubSdm.length})`}
            description="Tenaga ahli yang ditautkan ke klub ini dari menu Tenaga ahli. Tampil juga di halaman klub publik."
            actions={<ButtonLink href="/admin/sdm/new" size="sm" variant="secondary"><Plus className="h-3.5 w-3.5" /> Tambah tenaga ahli</ButtonLink>}
          />
          {clubSdm.length === 0 ? (
            <EmptyState icon={<BadgeCheck />} title="Belum ada tenaga ahli tertaut" description="Saat menambah atau mengubah tenaga ahli, pilih klub ini pada kolom Klub." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {clubSdm.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/sdm/${s.id}`} className="flex items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-foni-navy/[0.03]">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{s.name}</span>
                    <span className="text-slate-500">{SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role}</span>
                    <span className={s.certified === false ? "text-[12px] text-slate-400" : "text-[12px] font-semibold text-emerald-600"}>{s.certified === false ? "Belum tersertifikasi" : "Tersertifikasi"}</span>
                    <span className="hidden text-slate-400 sm:inline">{s.region}</span>
                    <span className="hidden tabular-nums text-slate-400 md:inline">{s.phone}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <AuditTrail row={klub} className="mt-5 max-w-2xl" />
    </>
  );
}
