import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import KlubAthletePicker from "@/components/admin/KlubAthletePicker";
import { Notice } from "@/components/admin/ui";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { fetchPesertaEvent, fetchPickerData, requirePeserta } from "../../data";
import { addFromAthletes } from "../../actions";

export const metadata: Metadata = { title: "Pilih dari klub & atlet" };

export default async function PilihPesertaPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const klubs = await fetchPickerData(session, evt);
  const mode = REGISTRATION_MODES.find((m) => m.value === evt.registration_mode) ?? REGISTRATION_MODES[0];
  const total = klubs.reduce((n, k) => n + k.athletes.length, 0);
  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader title="Pilih dari klub & atlet" description={`${evt.title} · Pendaftaran: ${mode.label}`} />
      <div className="mb-4">
        <Notice tone="info">
          Centang klub untuk memilih semua atlet aktifnya, atau buka klub untuk memilih atlet satu per satu. Kelas dihitung otomatis dari tahun lahir
          dan jenis kelamin (bisa diubah per peserta setelahnya). Atlet yang sudah terdaftar, tidak aktif, atau belum punya jenis kelamin dilewati.
          {session.role === "cabang" && !session.organizer ? ` Hanya klub di wilayah ${session.region}.` : ""}
        </Notice>
      </div>
      {!klubs.length || !total
        ? <Notice tone="warning">Belum ada klub atau atlet dalam cakupan Anda untuk event ini.</Notice>
        : <KlubAthletePicker klubs={klubs} add={addFromAthletes.bind(null, eventId)} backHref={`/admin/peserta/${eventId}`} />}
    </>
  );
}
