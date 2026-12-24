"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { buildTicketsPdf, registrationEmail, ticketFileName } from "@/lib/tickets";
import type { ParticipantRow } from "@/lib/participants";
import { fetchPesertaEvent, requirePeserta } from "./data";
import { ticketEvent, ticketPerson } from "./tickets";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Terima / tolak pendaftaran yang menunggu konfirmasi (RPC review_participants; notifikasi ke akun klub).
 * Pendaftar formulir publik yang punya email: diterima → email + tiket PDF; ditolak → email berisi alasan.
 */
export async function reviewRegistrations(eventId: string, ids: string[], accept: boolean, note: string): Promise<{ error?: string; done?: number; mailed?: number; mailFailed?: number }> {
  await requirePeserta("manage", eventId);
  const list = ids.filter((id) => UUID.test(id)).slice(0, 500);
  if (!list.length) return { error: "Pilih minimal satu pendaftar." };
  if (!accept && !note.trim()) return { error: "Isi alasan penolakan." };
  const supabase = await createServerSupabase();
  const { data: before } = await supabase.from("event_participants")
    .select("*, klub:klub_id(name, region, registered), athlete:athlete_id(member_no)").eq("event_id", eventId).in("id", list).eq("status", "pending");
  const { data: n, error } = await supabase.rpc("review_participants", { p_ids: list, p_accept: accept, p_note: note.trim() || null });
  if (error) return { error: /review_participants/.test(error.message) ? "Fitur pendaftaran belum aktif: jalankan migrasi 5900." : error.message };

  let mailed = 0, mailFailed = 0;
  const publicRows = ((before ?? []) as ParticipantRow[]).filter((p) => (p.source === "public" || p.source === "fidi") && p.email);
  if (publicRows.length && mailConfigured()) {
    const evt = await fetchPesertaEvent(eventId);
    if (evt) {
      const ev = ticketEvent(evt);
      for (const p of publicRows.slice(0, 40)) {
        const person = ticketPerson({ ...p, status: accept ? "registered" : "rejected" }, evt);
        const mail = registrationEmail(ev, p.name, accept ? "accepted" : "rejected", { note: note.trim() || null });
        const pdf = accept ? await buildTicketsPdf(ev, [person], p.name) : null;
        const res = await sendMail({
          to: [p.email!], subject: mail.subject, html: mail.html, text: mail.text,
          attachments: pdf ? [{ filename: ticketFileName(evt.title, p.name), content: pdf, contentType: "application/pdf" }] : [],
        });
        if (res.error) { mailFailed++; continue; }
        mailed++;
        if (accept) await supabase.from("event_participants").update({ ticket_sent_at: new Date().toISOString(), ticket_sent_to: p.email }).eq("id", p.id);
      }
    }
  }
  revalidatePath(`/admin/peserta/${eventId}`);
  revalidatePath("/admin/peserta");
  return { done: Number(n ?? 0), mailed, mailFailed };
}
