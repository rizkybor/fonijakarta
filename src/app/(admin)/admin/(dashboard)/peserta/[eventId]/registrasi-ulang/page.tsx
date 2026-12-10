import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import CheckinBoard from "@/components/admin/CheckinBoard";
import EventThumb from "@/components/admin/EventThumb";
import { eventYear, fetchPesertaEvent, fetchScopedKlubs, requirePeserta } from "../../data";
import { checkinPay, checkinRows, checkinSet, klubAthletes, onsiteParticipantInline } from "../../actions";
import { rupiah } from "@/lib/participants";

export const metadata: Metadata = { title: "Registrasi ulang" };

export default async function RegistrasiUlangPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ added?: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("checkin", eventId);
  const { added } = await searchParams;
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const [first, klubs] = await Promise.all([checkinRows(eventId), session.canManage ? fetchScopedKlubs(session, evt) : Promise.resolve([])]);
  return (
    <CheckinBoard
      eventId={eventId}
      header={
        <div className="mb-2 min-w-0">
          <Link href={session.canManage ? `/admin/peserta/${eventId}` : "/admin/peserta"} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> {session.canManage ? "Daftar peserta" : "Semua event"}</Link>
          <div className="mt-1.5 flex min-w-0 items-start gap-3">
          <EventThumb src={evt.image} alt={`Poster ${evt.title}`} width={48} />
          <div className="min-w-0">
          <h1 className="truncate text-[18px] font-bold text-slate-900">Registrasi ulang · {evt.title}</h1>
          <p className="text-[12.5px] text-slate-500">{evt.date ?? evt.starts_at}{evt.location ? ` · ${evt.location}` : ""}{evt.is_paid ? <> · <span className="font-semibold text-foni-navy">Berbayar {rupiah(evt.fee_amount)}{evt.onsite_payment ? " · bisa bayar di tempat" : ""}</span></> : null}</p>
          </div>
          </div>
        </div>
      }
      initial={first.rows}
      loadError={first.error}
      loadRows={checkinRows.bind(null, eventId)}
      setStatus={checkinSet.bind(null, eventId)}
      added={added?.slice(0, 120)}
      payment={evt.is_paid ? { onsite: evt.onsite_payment } : null}
      pay={evt.is_paid ? checkinPay.bind(null, eventId) : undefined}
      addForm={session.canManage ? {
        action: onsiteParticipantInline.bind(null, eventId),
        loadAthletes: klubAthletes.bind(null, eventId),
        klubs,
        mode: evt.registration_mode,
        eventYear: eventYear(evt),
        classes: evt.classes,
        payment: evt.is_paid ? { fee: evt.fee_amount ?? 0 } : null,
        isCabang: session.role === "cabang" && !session.organizer,
      } : undefined}
    />
  );
}
