import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ticket } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import TicketSender, { type TicketRowView } from "@/components/admin/TicketSender";
import { EmptyState, Notice } from "@/components/admin/ui";
import { mailConfigured } from "@/lib/mailer";
import { fetchPesertaEvent, migrationHint, requirePeserta } from "../../data";
import { fetchTicketGroups } from "../../tickets";
import { sendKlubTickets } from "../../ticketActions";

export const metadata: Metadata = { title: "Tiket peserta" };

export default async function TiketPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const { groups, error } = await fetchTicketGroups(eventId);
  const rows: TicketRowView[] = groups.map((g) => ({
    key: g.key, klub_id: g.klub_id, name: g.name, region: g.region, emails: g.emails,
    total: g.people.length, tickets: g.ticketCount, sent: g.sent, lastSent: g.lastSent, lastTo: g.lastTo, unreg: g.unreg,
  }));
  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader
        title="Tiket peserta"
        description={`${evt.title}${session.role === "cabang" && !session.organizer ? ` · klub di ${session.region}` : ""}`}
      />
      <div className="mb-4">
        <Notice tone="info">
          Atlet yang punya <b>kartu FIDI</b> registrasi ulang dengan QR kartu FIDI-nya, tanpa tiket. Tiket ber-QR hanya dibuat untuk peserta yang <b>belum punya FIDI</b> (belum terdaftar sebagai atlet, atau peserta umum).
          Setiap klub menerima satu email berisi daftar pesertanya (siapa memakai FIDI, siapa memakai tiket) dan PDF tiket bila ada. Email dikirim ke email profil klub dan email akun Pengurus Klub.
        </Notice>
      </div>
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {migrationHint(error)}</Notice></div> : null}
      {rows.length ? (
        <TicketSender eventId={eventId} rows={rows} configured={mailConfigured()} send={sendKlubTickets.bind(null, eventId)} />
      ) : (
        <EmptyState icon={<Ticket />} title="Belum ada peserta" description="Tambahkan atau impor peserta terlebih dahulu." />
      )}
    </>
  );
}
