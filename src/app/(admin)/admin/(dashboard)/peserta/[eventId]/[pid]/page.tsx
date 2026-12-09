import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/admin/PageHeader";
import ParticipantForm from "@/components/admin/ParticipantForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { createServerSupabase } from "@/lib/supabase/server";
import { PARTICIPANT_SOURCES, type ParticipantRow } from "@/lib/participants";
import { eventYear, fetchPesertaEvent, fetchScopedKlubs, requirePeserta } from "../../data";
import { klubAthletes, saveParticipant } from "../../actions";

export const metadata: Metadata = { title: "Ubah peserta" };

export default async function UbahPesertaPage({ params }: { params: Promise<{ eventId: string; pid: string }> }) {
  const { eventId, pid } = await params;
  const session = await requirePeserta("manage", eventId);
  if (!/^[0-9a-f-]{36}$/i.test(pid)) notFound();
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const supabase = await createServerSupabase();
  const [{ data }, klubs] = await Promise.all([
    supabase.from("event_participants").select("*").eq("id", pid).eq("event_id", eventId).maybeSingle(),
    fetchScopedKlubs(session, evt),
  ]);
  if (!data) notFound();
  const p = data as ParticipantRow & { updated_at: string; created_by: string | null; updated_by: string | null };
  // Klub peserta (mis. belum terdaftar / di luar daftar) tetap muncul di pilihan.
  if (p.klub_id && !klubs.some((k) => k.id === p.klub_id)) {
    const { data: k } = await supabase.from("klub").select("id, name, region, registered").eq("id", p.klub_id).maybeSingle();
    if (k) klubs.push({ ...(k as { id: string; name: string; region: string }), registered: Boolean(k.registered) });
  }
  return (
    <>
      <PageHeader title="Ubah peserta" description={`${evt.title} · kode tiket ${p.ticket_code} · sumber: ${PARTICIPANT_SOURCES[p.source] ?? p.source}`} />
      <ParticipantForm
        action={saveParticipant.bind(null, eventId, pid, false)}
        loadAthletes={klubAthletes.bind(null, eventId)}
        klubs={klubs}
        mode={evt.registration_mode}
        eventYear={eventYear(evt)}
        classes={evt.classes}
        payment={evt.is_paid ? { fee: evt.fee_amount ?? 0 } : null}
        initial={p}
        isCabang={session.role === "cabang" && !session.organizer}
        cancelHref={`/admin/peserta/${eventId}`}
      />
      <AuditTrail row={p} className="mt-5 max-w-3xl" />
    </>
  );
}
