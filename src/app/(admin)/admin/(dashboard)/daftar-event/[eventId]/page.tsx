import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, Trash2 } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import KlubRegisterForm, { AttachProofForm, type RegisterAthlete } from "@/components/admin/KlubRegisterForm";
import { Badge, EmptyState, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, IndexTd, trClass } from "@/components/admin/ui";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { classForAge, PARTICIPANT_STATUSES, REG_STATUSES, rupiah, suggestClass } from "@/lib/participants";
import { ageOn } from "@/lib/datetime";
import { PROOF_ACCEPT_ATTR } from "@/lib/registrationProof";
import { eventClassList, fitClass } from "@/lib/eventClasses";
import { attachProof, cancelRegistration, registerAthletes } from "../actions";
import { closedReason, fetchKlubRegistered, fetchMyRegistrations, type OpenEvent, requireKlubRegister, viaYaapOnly } from "../data";
import { yaapEventUrl } from "@/lib/yaap";

export const metadata: Metadata = { title: "Daftarkan atlet" };

const STATUS: Record<string, { label: string; tone: "info" | "success" | "warning" | "neutral" | "danger" }> = { ...PARTICIPANT_STATUSES, ...REG_STATUSES };
const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export default async function DaftarEventDetailPage({ params }: { params: Promise<{ eventId: string }> }) {
  const session = await requireKlubRegister();
  const { eventId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) notFound();
  const supabase = await createServerSupabase();
  const [{ data: evData }, { rows: mine, error: regErr }, klub, { data: ath }] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).maybeSingle(),
    fetchMyRegistrations(eventId),
    fetchKlubRegistered(session.klubId!),
    supabase.from("athletes").select("id, name, gender, class, member_no, status").eq("klub_id", session.klubId!).order("name"),
  ]);
  if (!evData) notFound();
  const evt = evData as OpenEvent;
  const closed = closedReason(evt, session, klub.registered);
  const mode = REGISTRATION_MODES.find((m) => m.value === evt.registration_mode);
  const taken = new Set(mine.map((r) => r.athlete_id).filter(Boolean));

  const ids = ((ath ?? []) as { id: string }[]).map((a) => a.id);
  const { data: prof } = ids.length ? await supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", ids) : { data: [] };
  const birth = new Map(((prof ?? []) as { athlete_id: string; birth_date: string | null }[]).map((p) => [p.athlete_id, p.birth_date ? Number(p.birth_date.slice(0, 4)) : null]));
  const birthDate = new Map(((prof ?? []) as { athlete_id: string; birth_date: string | null }[]).filter((p) => p.birth_date).map((p) => [p.athlete_id, p.birth_date!]));
  const year = Number(evt.starts_at?.slice(0, 4)) || new Date().getFullYear();
  const open = eventClassList(evt.classes);
  const athletes: RegisterAthlete[] = ((ath ?? []) as { id: string; name: string; gender: string | null; class: string | null; member_no: string | null; status: string | null }[])
    .filter((a) => !taken.has(a.id))
    .map((a) => {
      const g = a.gender === "L" || a.gender === "P" ? a.gender : null;
      // Kelas yang tidak dibuka di event langsung diganti kelas dibuka terdekat (aturan sama dengan database).
      // Kelas mengikuti usia pada tanggal event (migrasi 6900); kelas di data atlet hanya cadangan bila tanggal lahir kosong.
      const bd = birthDate.get(a.id);
      const byAge = classForAge(g, bd ? ageOn(bd, evt.starts_at ?? new Date()) : null) ?? suggestClass(g, birth.get(a.id) ?? null, year);
      return { id: a.id, name: a.name, gender: g, class: fitClass(a.class, open).cls, member_no: a.member_no, inactive: a.status === "inactive", suggested: fitClass(byAge, open).cls };
    });
  const hasResults = mine.some((r) => r.rank || r.result_status);
  const certCount = mine.filter((r) => r.cert_code).length;
  const unpaid = mine.filter((r) => r.payment_status === "unpaid" && r.status !== "rejected" && r.status !== "cancelled");

  return (
    <>
      <Link href="/admin/daftar-event" className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Semua event</Link>
      <PageHeader title={evt.title} description={[evt.date ?? evt.starts_at, evt.location, mode ? `Pendaftaran: ${mode.label}` : null].filter(Boolean).join(" · ")} />
      {regErr ? <div className="mb-4"><Notice tone="danger">Gagal memuat pendaftaran: {regErr}</Notice></div> : null}

      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-white px-4 py-3 text-[13px] text-slate-600">
        {evt.registration_deadline ? <span>Batas pendaftaran: <b className="text-slate-800">{fmt(evt.registration_deadline)}</b></span> : null}
        {evt.quota ? <span>Kuota: <b className="text-slate-800">{evt.quota} peserta</b></span> : null}
        {open ? <span>Kelas dibuka: <b className="text-slate-800">{open.join(", ")}</b></span> : null}
        {evt.is_paid ? <span>Biaya: <b className="text-slate-800">{rupiah(evt.fee_amount)} per peserta</b>{evt.onsite_payment ? " · bisa bayar di tempat" : ""}</span> : null}
        {evt.is_paid && evt.payment_info ? <span className="basis-full whitespace-pre-line text-slate-700">{evt.payment_info}</span> : null}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Panel className="xl:col-span-3">
          <PanelHeader title={`Pendaftaran ${klub.name} (${mine.length})`} description="Status ditentukan panitia. Pendaftaran yang masih menunggu atau ditolak bisa dibatalkan."
            actions={certCount > 1 ? <a href={`/admin/daftar-event/${eventId}/sertifikat`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-foni-navy hover:underline"><Award className="h-3.5 w-3.5" /> Semua sertifikat ({certCount})</a> : undefined} />
          {mine.length === 0 ? (
            <EmptyState title="Belum ada atlet didaftarkan" description={closed ? closed : "Pilih atlet di panel Daftarkan atlet."} />
          ) : (
            <TableWrap>
              <Table>
                <thead><tr><Th align="right">No</Th><Th>Atlet</Th><Th>Kelas</Th><Th>Status</Th>{hasResults ? <Th>Hasil</Th> : null}{evt.is_paid ? <Th>Bayar</Th> : null}<Th /></tr></thead>
                <tbody>
                  {mine.map((r, i) => (
                    <tr key={r.id} className={trClass}>
                      <IndexTd n={i + 1} />
                      <Td><div className="font-medium text-slate-900">{r.name}</div>{r.review_note ? <div className="text-[11.5px] italic text-red-700">{r.review_note}</div> : null}</Td>
                      <Td className="font-semibold">{r.class ?? "–"}{r.bib ? <span className="ml-1 font-normal text-slate-400">· No. {r.bib}</span> : null}</Td>
                      <Td><Badge tone={STATUS[r.status]?.tone ?? "neutral"}>{STATUS[r.status]?.label ?? r.status}</Badge></Td>
                      {hasResults ? <Td className="whitespace-nowrap text-[12.5px]">{r.result_status && r.result_status !== "ok" ? r.result_status.toUpperCase() : r.rank ? <b className="text-foni-navy">#{r.rank}</b> : "–"}{r.result_time ? <span className="text-slate-400"> · {r.result_time}</span> : null}</Td> : null}
                      {evt.is_paid ? <Td className="whitespace-nowrap text-[12.5px]">{r.payment_status === "paid" ? "Lunas" : r.payment_status === "waived" ? "Dibebaskan" : `${rupiah(r.amount_due)}${r.has_proof ? " · bukti terkirim" : ""}`}</Td> : null}
                      <Td align="right">
                        {r.cert_code ? <a href={`/admin/daftar-event/${eventId}/sertifikat?pid=${r.id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-foni-navy hover:underline"><Award className="h-3.5 w-3.5" /> Sertifikat</a> : null}
                        {r.status === "pending" || r.status === "rejected" ? (
                          <ActionButton action={cancelRegistration.bind(null, eventId, r.id)} variant="ghost" title={`Batalkan pendaftaran ${r.name}?`} confirm="Pendaftaran dihapus dan tidak lagi tampil ke panitia." confirmLabel="Batalkan">
                            <Trash2 className="h-3.5 w-3.5" /> Batalkan
                          </ActionButton>
                        ) : null}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
          {evt.is_paid && unpaid.length ? (
            <div className="border-t border-slate-100 px-4 py-3">
              <div className="mb-1.5 text-[13px] font-medium text-slate-800">Kirim bukti bayar ({rupiah(unpaid.reduce((n, r) => n + (r.amount_due ?? 0), 0))} untuk {unpaid.length} peserta belum lunas)</div>
              <AttachProofForm action={attachProof.bind(null, eventId, unpaid.map((r) => r.id))} proofAccept={PROOF_ACCEPT_ATTR} count={unpaid.length} />
            </div>
          ) : null}
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelHeader title="Daftarkan atlet" description={closed ? undefined : "Centang atlet, periksa kelasnya, lalu kirim. Kelas terisi dari data atlet atau usia."} />
          <div className="p-4">
            {closed ? (
              <Notice tone="warning">{closed}.{viaYaapOnly(evt, session) && yaapEventUrl(evt.yaap_event_id) ? <> <a href={yaapEventUrl(evt.yaap_event_id)!} target="_blank" rel="noopener" className="font-semibold underline">Buka di YAAP</a></> : null}</Notice>
            ) : (
              <KlubRegisterForm athletes={athletes} action={registerAthletes.bind(null, eventId)} paid={Boolean(evt.is_paid)} proofAccept={PROOF_ACCEPT_ATTR} />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
