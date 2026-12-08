import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import ParticipantSync from "@/components/admin/ParticipantSync";
import { Notice } from "@/components/admin/ui";
import { computeSync, fetchPesertaEvent, requirePeserta } from "../../data";
import { applySync } from "../../actions";

export const metadata: Metadata = { title: "Sinkronkan data peserta" };

export default async function SinkronPesertaPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const plan = await computeSync(session, evt);
  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader title="Sinkronkan data" description={`${evt.title} · bandingkan peserta dengan data klub & atlet terbaru`} />
      <div className="mb-4">
        <Notice tone="info">
          Periksa perubahan di bawah, hapus centang yang tidak diinginkan, lalu klik Terapkan. Nomor dada, status kehadiran, pembayaran,
          dan hasil tidak diubah. Peserta yang ditambahkan manual atau lewat impor (tanpa tautan data atlet) tidak ikut disinkronkan.
          {session.role === "cabang" && !session.organizer ? ` Hanya klub di wilayah ${session.region}.` : ""}
        </Notice>
      </div>
      <ParticipantSync plan={plan} apply={applySync.bind(null, eventId)} backHref={`/admin/peserta/${eventId}`} />
    </>
  );
}
