"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { buildTicketsPdf, needsTicket, ticketEmail, ticketFileName } from "@/lib/tickets";
import { fetchPesertaEvent, migrationHint, requirePeserta } from "./data";
import { fetchTicketGroups, ticketEvent, ticketPerson } from "./tickets";

export type SendTicketResult = { error?: string; sent?: number; to?: string[]; skipped?: string };

/**
 * Kirim pemberitahuan peserta + tiket (untuk peserta tanpa FIDI) satu klub lewat email (dipanggil satu per satu dari layar Kirim tiket agar tidak melewati batas waktu server).
 * onlyUnsent: hanya peserta yang belum pernah dikirimi tiket.
 */
export async function sendKlubTickets(eventId: string, klubId: string, onlyUnsent: boolean): Promise<SendTicketResult> {
  await requirePeserta("manage", eventId);
  if (!mailConfigured()) return { error: "Email belum dikonfigurasi (GMAIL_USER & GMAIL_APP_PASSWORD di Vercel)." };
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  const { groups, error } = await fetchTicketGroups(eventId);
  if (error) return { error: migrationHint(error) ?? error };
  const g = groups.find((x) => x.klub_id === klubId);
  if (!g) return { error: "Klub tidak ditemukan di daftar peserta (atau di luar wilayah Anda)." };
  if (!g.emails.length) return { error: `${g.name} belum punya email. Isi email di profil klub atau buat akun klub.` };
  const people = onlyUnsent ? g.people.filter((p) => !p.ticket_sent_at) : g.people;
  if (!people.length) return { skipped: "Semua peserta sudah pernah dikirimi tiket." };

  const ev = ticketEvent(evt);
  const persons = people.map((p) => ticketPerson(p, evt));
  // PDF tiket hanya untuk peserta tanpa kartu FIDI; pemegang FIDI cukup dicantumkan di email.
  const ticketed = persons.filter(needsTicket);
  const pdf = ticketed.length ? await buildTicketsPdf(ev, ticketed, g.name) : null;
  const mail = ticketEmail(ev, g.name, persons);
  const res = await sendMail({
    to: g.emails, subject: mail.subject, html: mail.html, text: mail.text,
    attachments: pdf ? [{ filename: ticketFileName(evt.title, g.name), content: pdf, contentType: "application/pdf" }] : [],
  });
  if (res.error) return { error: res.error };

  const supabase = await createServerSupabase();
  const { error: upErr } = await supabase.from("event_participants")
    .update({ ticket_sent_at: new Date().toISOString(), ticket_sent_to: g.emails.join(", ").slice(0, 320) })
    .in("id", people.map((p) => p.id));
  revalidatePath(`/admin/peserta/${eventId}/tiket`);
  if (upErr) return { sent: people.length, to: g.emails, error: `Email terkirim, tetapi status kirim gagal dicatat: ${migrationHint(upErr.message)}` };
  return { sent: people.length, to: g.emails };
}
