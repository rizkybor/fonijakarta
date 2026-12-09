import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/admin/PageHeader";
import ParticipantImport from "@/components/admin/ParticipantImport";
import { Notice } from "@/components/admin/ui";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { fetchPesertaEvent, requirePeserta } from "../../data";
import { commitImport, previewImport } from "../../actions";

export const metadata: Metadata = { title: "Impor peserta" };

export default async function ImporPesertaPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const mode = REGISTRATION_MODES.find((m) => m.value === evt.registration_mode) ?? REGISTRATION_MODES[0];
  const klubRequired = evt.registration_mode === "internal" || (session.role === "cabang" && !session.organizer);
  return (
    <>
      <PageHeader title="Impor peserta" description={`${evt.title} · Pendaftaran: ${mode.label}`} />
      <div className="mb-4 space-y-2">
        <Notice tone="info">
          Nama klub dicocokkan dengan daftar klub FONI{session.role === "cabang" && !session.organizer ? ` di ${session.region}` : ""}; nama peserta dicocokkan dengan atlet klub tersebut.
          Peserta yang tidak cocok tetap diimpor dengan catatan <b>Belum terdaftar sebagai atlet</b>. Kelas dihitung otomatis dari jenis kelamin dan tahun lahir bila kolom Kelas kosong.
          {evt.registration_mode === "antar_klub" ? " Event ini antar klub FONI: baris dengan klub yang belum berstatus terdaftar akan ditolak; baris tanpa klub tetap diimpor dengan tanda Tanpa klub." : ""}
        </Notice>
      </div>
      <ParticipantImport
        preview={previewImport.bind(null, eventId)}
        commit={commitImport.bind(null, eventId)}
        backHref={`/admin/peserta/${eventId}`}
        klubRequired={klubRequired}
      />
    </>
  );
}
