import "server-only";

import { redirect } from "next/navigation";
import { hasPermission, requireAdmin, type AdminSession } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import type { RegistrationMode } from "@/lib/validations/events";
import type { ParticipantRow } from "@/lib/participants";
import { eventAccess, ownsEvent } from "../events/access";

export type PesertaSession = AdminSession & { canManage: boolean; canCheckin: boolean; organizer: boolean; canResults: boolean };

/**
 * Akses menu Peserta event: hak peserta.manage (kelola) dan/atau registrasi.checkin (registrasi ulang).
 * Penyelenggara (Pengurus Cabang/Klub pemilik event, migrasi 5800) boleh keduanya untuk event miliknya:
 * beri eventId agar kepemilikan diperiksa. Tanpa eventId, akun dengan events.own boleh membuka daftar event.
 */
export async function requirePeserta(need: "manage" | "checkin" | "any" = "any", eventId?: string): Promise<PesertaSession> {
  const session = await requireAdmin();
  let canManage = session.role !== "klub" && hasPermission(session, "peserta.manage");
  let canCheckin = session.role !== "klub" && hasPermission(session, "registrasi.checkin");
  let organizer = false;
  if (eventId && /^[0-9a-f-]{36}$/i.test(eventId) && eventAccess(session).own) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from("events").select("owner_level, owner_region, owner_klub_id").eq("id", eventId).maybeSingle();
    if (data && ownsEvent(session, data)) { organizer = true; canManage = true; canCheckin = true; }
  }
  const own = !eventId && eventAccess(session).own;
  const ok = need === "manage" ? canManage : need === "checkin" ? canCheckin : canManage || canCheckin || own;
  if (!ok) redirect("/admin?forbidden=1");
  // Hasil & sertifikat (sama dengan can_manage_results di database): Pengprov, atau penyelenggara dengan hak events.results.
  const canResults = session.role === "superadmin" || session.role === "admin" || (organizer && hasPermission(session, "events.results"));
  return { ...session, canManage, canCheckin, organizer, canResults };
}

/** Halaman/aksi hasil & sertifikat satu event. */
export async function requireResults(eventId: string): Promise<PesertaSession> {
  const session = await requirePeserta("manage", eventId);
  if (!session.canResults) redirect(`/admin/peserta/${eventId}`);
  return session;
}

export type PesertaEvent = {
  id: string; title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null;
  status: string; registration_mode: RegistrationMode; owner_klub_id: string | null;
  /** Biaya (migrasi 5700); false/null bila kolom belum ada. */
  is_paid: boolean; fee_amount: number | null; payment_info: string | null; onsite_payment: boolean;
};

export async function fetchPesertaEvent(id: string): Promise<PesertaEvent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createServerSupabase();
  // "*" agar tetap terbaca sebelum migrasi 5500 (registration_mode) dijalankan.
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const e = data as Record<string, unknown>;
  return {
    id: e.id as string, title: e.title as string, date: (e.date as string) ?? null, starts_at: (e.starts_at as string) ?? null,
    ends_at: (e.ends_at as string) ?? null, location: (e.location as string) ?? null, status: e.status as string,
    registration_mode: ((e.registration_mode as RegistrationMode) ?? "antar_klub"), owner_klub_id: (e.owner_klub_id as string) ?? null,
    is_paid: Boolean(e.is_paid), fee_amount: (e.fee_amount as number) ?? null, payment_info: (e.payment_info as string) ?? null, onsite_payment: e.onsite_payment !== false,
  };
}

export const eventYear = (e: Pick<PesertaEvent, "starts_at">) => Number(e.starts_at?.slice(0, 4)) || new Date().getFullYear();

export type ScopedKlub = { id: string; name: string; region: string; registered: boolean };

/** Klub yang boleh dipilih sesi ini (cabang: wilayahnya; penyelenggara: semua; event internal: klub penyelenggara). */
export async function fetchScopedKlubs(session: PesertaSession, evt?: Pick<PesertaEvent, "registration_mode" | "owner_klub_id">): Promise<ScopedKlub[]> {
  const supabase = await createServerSupabase();
  let q = supabase.from("klub").select("id, name, region, registered").order("region").order("name");
  if (evt?.registration_mode === "internal" && evt.owner_klub_id) q = q.eq("id", evt.owner_klub_id);
  else if (session.role === "cabang" && session.region && !session.organizer) q = q.eq("region", session.region);
  const { data } = await q;
  return ((data ?? []) as ScopedKlub[]).map((k) => ({ ...k, registered: Boolean(k.registered) }));
}

/**
 * Peserta event sesuai cakupan (RLS: cabang hanya klub di wilayahnya).
 * Bawaan tanpa pendaftaran yang menunggu konfirmasi/ditolak (migrasi 5900); `registrations` = hanya keduanya.
 */
export async function fetchParticipants(eventId: string, which: "confirmed" | "registrations" = "confirmed"): Promise<{ rows: ParticipantRow[]; error: string | null }> {
  const supabase = await createServerSupabase();
  let q = supabase
    .from("event_participants")
    .select("*, klub:klub_id(name, region, registered), athlete:athlete_id(member_no)")
    .eq("event_id", eventId);
  q = which === "confirmed" ? q.not("status", "in", "(pending,rejected)").order("name") : q.in("status", ["pending", "rejected"]).order("created_at", { ascending: false });
  const { data, error } = await q;
  return { rows: (data ?? []) as ParticipantRow[], error: error?.message ?? null };
}

export const migrationHint = (msg: string | null) =>
  msg && /event_participants|registration_mode|checkin_|schema cache|does not exist/i.test(msg)
    ? `${msg}. Jalankan migrasi 20261208005500_event_participants.sql terlebih dahulu.`
    : msg;
