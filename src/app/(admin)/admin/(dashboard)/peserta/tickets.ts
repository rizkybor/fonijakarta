import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";
import { amountDue, memberNote, originLabel, type ParticipantRow } from "@/lib/participants";
import type { TicketEvent, TicketPerson } from "@/lib/tickets";
import { fetchParticipants, type PesertaEvent } from "./data";

/** Kelompok pengiriman tiket: satu per klub, plus satu kelompok "umum" (peserta tanpa klub; tanpa email). */
export type TicketGroup = {
  key: string; klub_id: string | null; name: string; region: string | null; emails: string[];
  people: ParticipantRow[]; sent: number; lastSent: string | null; lastTo: string | null; unreg: number;
  /** Peserta tanpa kartu FIDI (perlu tiket). */
  ticketCount: number;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function fetchTicketGroups(eventId: string): Promise<{ groups: TicketGroup[]; error: string | null }> {
  const { rows, error } = await fetchParticipants(eventId);
  if (error) return { groups: [], error };
  const active = rows.filter((p) => p.status !== "cancelled");
  const klubIds = [...new Set(active.map((p) => p.klub_id).filter(Boolean))] as string[];

  // Email tujuan: email resmi klub (profil klub) + email akun Pengurus Klub, tanpa duplikat.
  const emails = new Map<string, string[]>();
  if (klubIds.length) {
    const supabase = await createServerSupabase();
    const [{ data: kl }, { data: acc }] = await Promise.all([
      supabase.from("klub").select("id, email").in("id", klubIds),
      supabase.rpc("klub_account_list"),
    ]);
    const add = (id: string, e: string | null | undefined) => {
      const v = e?.trim().toLowerCase();
      if (!v || !EMAIL.test(v)) return;
      const list = emails.get(id) ?? [];
      if (!list.includes(v)) emails.set(id, [...list, v]);
    };
    for (const k of (kl ?? []) as { id: string; email: string | null }[]) add(k.id, k.email);
    for (const a of (acc ?? []) as { klub_id: string; email: string }[]) if (klubIds.includes(a.klub_id)) add(a.klub_id, a.email);
  }

  const map = new Map<string, TicketGroup>();
  for (const p of active) {
    const key = p.klub_id ?? "umum";
    const g = map.get(key) ?? {
      key, klub_id: p.klub_id, name: p.klub?.name ?? "Peserta tanpa klub", region: p.klub?.region ?? null,
      emails: p.klub_id ? (emails.get(p.klub_id) ?? []) : [], people: [], sent: 0, lastSent: null, lastTo: null, unreg: 0, ticketCount: 0,
    };
    g.people.push(p);
    if (p.ticket_sent_at) {
      g.sent++;
      if (!g.lastSent || p.ticket_sent_at > g.lastSent) { g.lastSent = p.ticket_sent_at; g.lastTo = p.ticket_sent_to ?? null; }
    }
    if (p.klub_id && !p.athlete_id) g.unreg++;
    if (!p.athlete?.member_no) g.ticketCount++;
    map.set(key, g);
  }
  const groups = [...map.values()].sort((a, b) => Number(a.key === "umum") - Number(b.key === "umum") || a.name.localeCompare(b.name, "id"));
  for (const g of groups) g.people.sort((a, b) => a.name.localeCompare(b.name, "id"));
  return { groups, error: null };
}

export const ticketEvent = (e: PesertaEvent): TicketEvent => ({
  title: e.title, when: e.date ?? e.starts_at ?? "", location: e.location,
  fee: e.is_paid ? { amount: e.fee_amount ?? 0, info: e.payment_info, onsite: e.onsite_payment } : null,
});

export const ticketPerson = (p: ParticipantRow, e?: PesertaEvent): TicketPerson => ({
  due: e?.is_paid ? amountDue(p, e) : null, pay: e?.is_paid ? p.payment_status ?? "unpaid" : null,
  name: p.name, gender: p.gender, class: p.class, bib: p.bib, ticket_code: p.ticket_code, fidi: p.athlete?.member_no ?? null,
  origin: originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name }),
  note: memberNote({ klub_id: p.klub_id, has_athlete: Boolean(p.athlete_id), has_fidi: Boolean(p.athlete?.member_no) })?.key === "unregistered" ? "Belum terdaftar sebagai atlet" : null,
});
