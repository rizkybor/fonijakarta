import Link from "next/link";
import { checkClass } from "@/lib/athleteClass";
import { iofProfileUrl } from "@/lib/iof";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Phone, Mail, MapPin, CreditCard, CalendarDays, Flag, ClipboardList, IdCard, ExternalLink, Trophy, Award } from "lucide-react";
import EventThumb from "@/components/admin/EventThumb";
import AchievementBadges from "@/components/admin/AchievementBadges";
import { computeAchievements } from "@/lib/achievements";
import { PARTICIPANT_STATUSES, type ParticipantStatus } from "@/lib/participants";
import { RESULT_STATUSES } from "@/lib/validations/events";
import { hasPermission, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import Avatar from "@/components/Avatar";
import { Badge, ButtonLink, buttonClass, EmptyState, Notice, Panel, PanelBody, PanelHeader, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { fetchActivePointSystems } from "@/lib/points";
import { CR_STATUS, CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";
import { RESULT_STATUS, type ResultStatus } from "@/lib/validations/delegasi";
import { fmtResultTime as fmtTime } from "@/lib/results/time";
import { recapScope, type RecapRow } from "../data";
import { fmtDate as fmtDateLongBase, fmtDateTime } from "@/lib/datetime";
import AuditTrail from "@/components/admin/AuditTrail";
import FidiLink from "@/components/admin/FidiLink";
import TransferAthlete, { type TransferKlub } from "@/components/admin/TransferAthlete";
import { transferAthlete } from "../actions";
import { fidiMissing } from "@/lib/fidi";
import StatusTimeline from "@/components/admin/StatusTimeline";
import { fetchStatusHistory } from "@/lib/audit";
const fmtDateLong = (v: string | null | undefined) => fmtDateLongBase(v, "long");

export const metadata: Metadata = { title: "Detail Atlet" };

type DelegationRow = { id: string; bib: string | null; result_status: ResultStatus; result_time: string | null; result_rank: number | null; notes: string | null;
  delegations: { id: string; name: string; location: string | null; starts_at: string | null; status: string } | null;
  delegation_categories: { name: string; class: string } | null };

type EventHistoryRow = { participant_id: string; event_id: string; title: string; starts_at: string | null; ends_at: string | null; location: string | null; image: string | null;
  class: string | null; bib: string | null; status: string; checked_in_at: string | null; rank: number | null; result_time: string | null; result_status: string | null;
  points: Record<string, number> | null; cert_code: string | null; results_published: boolean; klub_name: string | null };

const fmtDate = (iso: string | null | undefined, withTime = false) => (withTime ? fmtDateTime(iso, { style: "long" }) : fmtDateLong(iso));
const CR_TONE: Record<string, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", rejected: "danger" };
const RES_TONE: Record<ResultStatus, "neutral" | "success" | "warning" | "danger"> = { pending: "neutral", finish: "success", dnf: "warning", dsq: "danger", dns: "neutral" };

function Item({ icon: Icon, label, value }: { icon: typeof Phone; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foni-orange" />
      <div className="min-w-0"><div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</div><div className="text-[13px] text-slate-800 break-words">{value || "–"}</div></div>
    </div>
  );
}

export default async function AtletDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("atlet.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createServerSupabase();
  const scope = recapScope(session);

  const [{ data: rec, error }, systems, deleg, crs, evh] = await Promise.all([
    supabase.from("athlete_recap").select("*").eq("id", id).maybeSingle(),
    fetchActivePointSystems(supabase),
    supabase.from("delegation_athletes").select("id, bib, result_status, result_time, result_rank, notes, delegations(id, name, location, starts_at, status), delegation_categories(name, class)").eq("athlete_id", id),
    supabase.from("change_requests").select("*").eq("target_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.rpc("athlete_event_history", { p_athlete_id: id }),
  ]);
  const crEvents = await fetchStatusHistory("change_requests", ((crs.data ?? []) as { id: string }[]).map((c) => c.id));
  if (error) return <><PageHeader title="Detail atlet" /><Notice tone="danger">Gagal memuat: {error.message}. Pastikan migrasi database (lihat supabase/README.md) sudah dijalankan.</Notice></>;
  if (!rec) notFound();
  const a = rec as RecapRow;
  const classCheck = checkClass(a.class, a.birth_date);
  // Cakupan berjenjang ditegakkan lagi di sini (selain RLS data pribadi)
  if ((scope.region && a.region !== scope.region) || (scope.klubId && a.klub_id !== scope.klubId)) notFound();

  const history = ((deleg.data ?? []) as unknown as DelegationRow[]).sort((x, y) => (y.delegations?.starts_at ?? "").localeCompare(x.delegations?.starts_at ?? ""));
  const requests = (crs.data ?? []) as ChangeRequestRow[];
  const canSeeProfile = a.phone !== null || a.email !== null || a.birth_date !== null || a.address !== null || a.joined_at !== null || a.si_card !== null || a.notes !== null || a.birth_place !== null;
  const editHref = hasPermission(session, "klub.manage") && session.role !== "klub" ? `/admin/klub/${a.klub_id}/atlet/${a.id}` : session.role === "klub" ? `/admin/klub-saya/atlet/${a.id}` : null;
  const finishes = history.filter((h) => h.result_status === "finish");
  // Pindah klub: provinsi (semua klub) & cabang (klub di wilayahnya); akun klub tidak.
  const canTransfer = hasPermission(session, "klub.manage") && session.role !== "klub";
  const [klubList, transfers] = await Promise.all([
    canTransfer ? (() => { let q = supabase.from("klub").select("id, name, region").order("name"); if (session.role === "cabang") q = q.eq("region", session.region ?? ""); return q; })() : Promise.resolve({ data: [] }),
    supabase.from("athlete_transfers").select("id, from_klub_name, to_klub_name, note, moved_at").eq("athlete_id", id).order("moved_at", { ascending: false }),
  ]);
  const transferRows = (transfers.error ? [] : transfers.data ?? []) as { id: string; from_klub_name: string; to_klub_name: string; note: string | null; moved_at: string }[];
  // Riwayat event FONI DKI (migrasi 7400); null = fungsi belum ada
  const events = evh.error ? null : ((evh.data ?? []) as EventHistoryRow[]);
  const attended = (events ?? []).filter((e) => e.status === "checked_in");
  const eventPodium = (events ?? []).filter((e) => e.rank != null && e.rank <= 3 && (e.result_status ?? "ok") === "ok").length;
  const canOpenPeserta = hasPermission(session, "peserta.manage") && session.role !== "klub";
  const systemName = new Map(systems.map((sys) => [sys.id, sys.name]));
  const achievements = computeAchievements({
    events: events ?? [],
    delegations: history.map((h) => ({ starts_at: h.delegations?.starts_at ?? null, result_status: h.result_status, result_rank: h.result_rank, name: h.delegations?.name ?? "" })),
    iofId: a.iof_id,
  });
  const podium = finishes.filter((h) => (h.result_rank ?? 99) <= 3).length;

  return (
    <>
      <div className="mb-3"><Link href="/admin/atlet" className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Rekap atlet</Link></div>
      <PageHeader title={a.name} description={`${a.klub_name} · ${a.region}${a.member_no ? ` · No. anggota ${a.member_no}` : ""}`} actions={<>
        <FidiLink href={`/admin/atlet/${a.id}/kartu`} missing={fidiMissing(a)} className={buttonClass("primary", "md")} title="Unduh FIDI (PDF)"><IdCard className="h-4 w-4" /> FIDI (PDF)</FidiLink>
        {canTransfer ? <TransferAthlete athleteName={a.name} currentKlubId={a.klub_id} currentKlubName={a.klub_name} klubs={(klubList.data ?? []) as TransferKlub[]} action={transferAthlete.bind(null, a.id)} /> : null}
        {editHref ? <ButtonLink href={editHref} variant="secondary"><Pencil className="h-4 w-4" /> {session.role === "klub" ? "Ajukan perubahan" : "Ubah data"}</ButtonLink> : null}
      </>} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-1">
          <Panel>
            <PanelBody className="flex flex-col items-center text-center">
              <Avatar src={a.photo} alt="" size={112} className="rounded-2xl ring-4 ring-foni-navy/5" />
              <div className="font-display mt-3 text-[18px] uppercase text-foni-navy">{a.name}</div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                <Badge tone="info">{a.class}</Badge>
                <Badge tone="neutral">{a.gender === "L" ? "Laki-laki" : "Perempuan"}</Badge>
                {a.age != null ? <Badge tone="neutral">{a.age} tahun</Badge> : null}
                {a.status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="warning">Nonaktif</Badge>}
              </div>
              {classCheck && classCheck.status !== "ok" ? (
                <p className={`mt-2 rounded-md px-3 py-1.5 text-[12.5px] ${classCheck.status === "invalid" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{classCheck.message}</p>
              ) : null}
              {a.member_no || a.iof_id ? (
                <div className="mt-3 grid w-full grid-cols-2 gap-2 text-left">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">FiDi ID</div>
                    <div className="mt-0.5 truncate font-mono text-[12.5px] font-semibold text-slate-800">{a.member_no ?? "–"}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">IOF ID</div>
                    {a.iof_id ? (
                      <a href={iofProfileUrl(a.iof_id)} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 font-mono text-[12.5px] font-semibold text-foni-navy hover:underline" title="Profil di IOF Ranking">
                        <span className="truncate">{a.iof_id}</span> <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : <div className="mt-0.5 font-mono text-[12.5px] text-slate-400">–</div>}
                  </div>
                </div>
              ) : null}
              <div className="mt-3 text-[12.5px] text-slate-500">
                <Link href={session.role === "klub" ? "/admin/klub-saya" : `/admin/klub/${a.klub_id}`} className="font-medium text-foni-navy hover:underline">{a.klub_name}</Link>
                <span> · {a.region}</span>{a.klub_registered ? null : <span className="text-amber-600"> · klub belum terdaftar</span>}
              </div>
            </PanelBody>
            <div className={`grid ${events ? "grid-cols-4" : "grid-cols-3"} divide-x divide-slate-100 border-t border-slate-100`}>
              {[...(events ? [{ l: "Event", v: events.length }] : []), { l: "Total poin", v: a.points_total }, { l: "Delegasi", v: a.delegation_count }, { l: "Terbaik", v: a.best_rank ? `#${a.best_rank}` : "–" }].map((t) => (
                <div key={t.l} className="px-2 py-2.5 text-center"><div className="font-display text-[18px] leading-none text-foni-navy tabular-nums">{t.v}</div><div className="mt-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{t.l}</div></div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Data diri" description="Tidak tampil di situs publik." />
            <PanelBody className="space-y-3">
              {canSeeProfile ? (
                <>
                  <Item icon={CalendarDays} label="Lahir" value={a.birth_date ? `${a.birth_place ? `${a.birth_place}, ` : ""}${fmtDate(a.birth_date)} (${a.age} tahun)` : a.birth_place} />
                  <Item icon={Phone} label="Telepon / WhatsApp" value={a.phone ? <a href={`https://wa.me/${a.phone.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noopener noreferrer" className="text-foni-navy hover:underline">{a.phone}</a> : null} />
                  <Item icon={Mail} label="Email" value={a.email ? <a href={`mailto:${a.email}`} className="text-foni-navy hover:underline">{a.email}</a> : null} />
                  <Item icon={MapPin} label="Alamat" value={a.address} />
                  <Item icon={CreditCard} label="SI card" value={a.si_card} />
                  <Item icon={CalendarDays} label="Bergabung" value={a.joined_at ? fmtDate(a.joined_at) : null} />
                  {a.notes ? <div className="rounded-md bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600 whitespace-pre-line">{a.notes}</div> : null}
                </>
              ) : (
                <p className="text-[12.5px] text-slate-500">Belum ada data diri.{editHref ? " Lengkapi lewat tombol Ubah data." : ""}</p>
              )}
            </PanelBody>
          </Panel>
        </div>

        <div className="space-y-5 xl:col-span-2">
          <AchievementBadges items={achievements} note={events === null ? "Lencana dari riwayat event belum aktif (migrasi 7400)." : undefined} />

          <Panel>
            <PanelHeader title="Poin" description={systems.length ? "Mengikuti sistem poin yang aktif." : "Belum ada sistem poin aktif."} />
            {systems.length ? (
              <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-3 lg:grid-cols-4">
                {systems.map((s) => (
                  <div key={s.id} className="bg-white px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{s.name}</div>
                    <div className="font-display mt-1 text-[22px] leading-none text-foni-navy tabular-nums">{a.points[s.id] ?? 0}</div>
                    {s.description ? <div className="mt-1 truncate text-[11.5px] text-slate-400">{s.description}</div> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </Panel>

          <Panel>
            <PanelHeader title={`Riwayat event FONI DKI${events ? ` (${events.length})` : ""}`} description={events?.length ? `${attended.length} hadir · ${eventPodium} podium (peringkat 1–3)` : "Event yang diikuti atlet ini di FONI DKI Jakarta."} />
            {events === null ? (
              <div className="p-4"><Notice tone="info">Riwayat event belum aktif. Jalankan migrasi 20261210007400_athlete_event_history.sql.</Notice></div>
            ) : events.length === 0 ? (
              <EmptyState icon={<Trophy />} title="Belum pernah mengikuti event" description="Riwayat muncul setelah atlet terdaftar sebagai peserta event FONI DKI." />
            ) : (
              <TableWrap>
                <Table className="min-w-[620px]">
                  <thead><tr><Th>Event</Th><Th>Kelas</Th><Th className="hidden md:table-cell">BIB</Th><Th>Kehadiran</Th><Th>Hasil</Th><Th /></tr></thead>
                  <tbody>
                    {events.map((e) => {
                      const st = PARTICIPANT_STATUSES[e.status as ParticipantStatus];
                      const pts = Object.entries(e.points ?? {}).filter(([, v]) => Number(v) > 0);
                      const resultOk = (e.result_status ?? "ok") === "ok";
                      return (
                        <tr key={e.participant_id} className={trClass}>
                          <Td>
                            <div className="flex items-center gap-3">
                              <EventThumb src={e.image} alt={e.title} width={32} />
                              <div className="min-w-0">
                                <Link href={canOpenPeserta ? `/admin/peserta/${e.event_id}` : `/events/${e.event_id}`} className="font-medium text-slate-900 hover:text-foni-navy hover:underline">{e.title}</Link>
                                <div className="text-[11.5px] text-slate-400">{[fmtDate(e.starts_at), e.location].filter((x) => x && x !== "–").join(" · ")}</div>
                              </div>
                            </div>
                          </Td>
                          <Td className="font-semibold">{e.class ?? "–"}</Td>
                          <Td className="hidden md:table-cell tabular-nums">{e.bib ?? "–"}</Td>
                          <Td>{st ? <Badge tone={st.tone}>{st.label}</Badge> : <Badge tone="neutral">{e.status}</Badge>}</Td>
                          <Td>
                            {e.rank != null || (e.result_status && !resultOk) ? (
                              <>
                                <Badge tone={!resultOk ? "warning" : e.rank != null && e.rank <= 3 ? "success" : "info"}>
                                  {resultOk ? `#${e.rank}${e.result_time ? ` · ${fmtTime(e.result_time)}` : ""}` : (RESULT_STATUSES[e.result_status as keyof typeof RESULT_STATUSES] ?? e.result_status)}
                                </Badge>
                                {pts.length ? <div className="mt-1 text-[11px] text-slate-500">{pts.map(([k, v]) => `+${v} ${systemName.get(k) ?? "poin"}`).join(" · ")}</div> : null}
                                {!e.results_published ? <div className="mt-1 text-[11px] text-amber-600">Hasil belum diterbitkan</div> : null}
                              </>
                            ) : <span className="text-[12px] text-slate-400">{e.results_published ? "–" : "Belum ada hasil"}</span>}
                          </Td>
                          <Td align="right">
                            {e.cert_code ? <a href={`/sertifikat/${e.cert_code}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] font-semibold text-foni-navy hover:underline" title="Lihat sertifikat"><Award className="h-3.5 w-3.5" /> Sertifikat</a> : null}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            )}
          </Panel>

          <Panel>
            <PanelHeader title={`Riwayat delegasi (${history.length})`} description={history.length ? `${finishes.length} finis · ${podium} podium` : "Keikutsertaan mewakili FONI DKI Jakarta."} />
            {history.length === 0 ? (
              <EmptyState icon={<Flag />} title="Belum pernah didelegasikan" description="Riwayat muncul setelah atlet dipilih dalam delegasi." />
            ) : (
              <TableWrap>
                <Table className="min-w-[560px]">
                  <thead><tr><Th>Event</Th><Th>Kategori</Th><Th className="hidden md:table-cell">Bib</Th><Th>Hasil</Th><Th className="hidden lg:table-cell">Catatan</Th></tr></thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id} className={trClass}>
                        <Td>
                          <Link href={`/admin/delegasi/${h.delegations?.id}`} className="font-medium text-slate-900 hover:text-foni-navy hover:underline">{h.delegations?.name ?? "–"}</Link>
                          <div className="text-[11.5px] text-slate-400">{[h.delegations?.location, fmtDate(h.delegations?.starts_at)].filter((x) => x && x !== "–").join(" · ")}</div>
                        </Td>
                        <Td>{h.delegation_categories ? `${h.delegation_categories.name} · ${h.delegation_categories.class}` : "–"}</Td>
                        <Td className="hidden md:table-cell tabular-nums">{h.bib ?? "–"}</Td>
                        <Td><Badge tone={RES_TONE[h.result_status]}>{h.result_status === "finish" ? `#${h.result_rank ?? "–"} · ${fmtTime(h.result_time)}` : RESULT_STATUS[h.result_status]}</Badge></Td>
                        <Td className="hidden lg:table-cell text-slate-500">{h.notes ?? ""}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            )}
          </Panel>

          {transferRows.length ? (
            <Panel>
              <PanelHeader title={`Riwayat pindah klub (${transferRows.length})`} description="Nomor FiDi tetap sama setelah pindah klub." />
              <ul className="divide-y divide-slate-100">
                {transferRows.map((t) => (
                  <li key={t.id} className="px-5 py-3 text-[13px]">
                    <div className="font-medium text-slate-800">{t.from_klub_name} → {t.to_klub_name}</div>
                    <div className="text-[12px] text-slate-500">{fmtDateTime(t.moved_at)}{t.note ? ` · ${t.note}` : ""}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel>
            <PanelHeader title={`Riwayat pengajuan (${requests.length})`} description="Perubahan data yang diajukan akun klub." />
            {requests.length === 0 ? (
              <EmptyState icon={<ClipboardList />} title="Belum ada pengajuan" description="Pengajuan perubahan dari akun klub akan tercatat di sini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {requests.map((cr) => (
                  <li key={cr.id} className="px-4 py-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><span className="font-medium text-slate-900">{CR_TYPES[cr.type] ?? cr.type}</span><span className="text-slate-400"> · {fmtDate(cr.created_at, true)}</span></div>
                      <Badge tone={CR_TONE[cr.status]}>{CR_STATUS[cr.status]}</Badge>
                    </div>
                    <div className="mt-2"><StatusTimeline events={crEvents.filter((e) => e.entity_id === cr.id)} labels={{ pending: { label: "Menunggu", tone: "warning" }, approved: { label: "Disetujui", tone: "success" }, rejected: { label: "Ditolak", tone: "danger" } }} current={cr.status} compact /></div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <AuditTrail row={a} />
        </div>
      </div>
    </>
  );
}
