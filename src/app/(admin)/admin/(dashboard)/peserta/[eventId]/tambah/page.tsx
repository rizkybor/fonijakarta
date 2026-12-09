import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/admin/PageHeader";
import ParticipantForm from "@/components/admin/ParticipantForm";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { eventYear, fetchPesertaEvent, fetchScopedKlubs, requirePeserta } from "../../data";
import { klubAthletes, saveParticipant } from "../../actions";

export const metadata: Metadata = { title: "Tambah peserta" };

export default async function TambahPesertaPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ onsite?: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const onsite = (await searchParams).onsite === "1";
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const klubs = await fetchScopedKlubs(session, evt);
  const mode = REGISTRATION_MODES.find((m) => m.value === evt.registration_mode) ?? REGISTRATION_MODES[0];
  return (
    <>
      <PageHeader title={onsite ? "Daftar di tempat" : "Tambah peserta"} description={`${evt.title} · Pendaftaran: ${mode.label}`} />
      <ParticipantForm
        action={saveParticipant.bind(null, eventId, null, onsite)}
        loadAthletes={klubAthletes.bind(null, eventId)}
        klubs={klubs}
        mode={evt.registration_mode}
        eventYear={eventYear(evt)}
        classes={evt.classes}
        payment={evt.is_paid ? { fee: evt.fee_amount ?? 0 } : null}
        onsite={onsite}
        isCabang={session.role === "cabang" && !session.organizer}
        cancelHref={onsite ? `/admin/peserta/${eventId}/registrasi-ulang` : `/admin/peserta/${eventId}`}
      />
    </>
  );
}
