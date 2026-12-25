import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/events";
import { redirect } from "next/navigation";
import { hasPermission, requireRole, type AdminSession } from "@/lib/auth/admin";
import type { RegistrationMode } from "@/lib/validations/events";

/** Akun klub dengan hak "Daftar event" (events.register, bisa dinonaktifkan Pengurus Provinsi di Peran & hak). */
export async function requireKlubRegister(): Promise<AdminSession> {
  const session = await requireRole("klub");
  if (!hasPermission(session, "events.register")) redirect("/admin?forbidden=1");
  return session;
}

export type OpenEvent = {
  id: string; title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null;
  status: string; approval_status: string | null; registration_mode: RegistrationMode; owner_klub_id: string | null;
  is_paid: boolean | null; fee_amount: number | null; payment_info: string | null; onsite_payment: boolean | null;
  registration_deadline: string | null; quota: number | null; image: string | null; classes?: string[] | null;
  /** Integrasi YAAP (migrasi 8300). */
  yaap_event_id?: string | null; yaap_paid?: boolean | null;
};

/** Event YAAP berbayar: klub (selain penyelenggara) mendaftar & membayar di YAAP, bukan di sini. */
export const viaYaapOnly = (e: OpenEvent, s: AdminSession) =>
  Boolean(e.yaap_event_id) && e.yaap_paid !== false && e.owner_klub_id !== s.klubId;
export type MyRegistration = {
  id: string; event_id: string; athlete_id: string | null; name: string; gender: string; class: string | null; bib: string | null;
  status: string; payment_status: string | null; amount_due: number | null; review_note: string | null; has_proof: boolean; created_at: string;
  /** Hasil (migrasi 6000; hanya bila sudah terbit). */
  rank?: number | null; result_time?: string | null; result_status?: string | null; cert_code?: string | null;
};

/** Alasan klub tidak bisa mendaftar (null = boleh). Sama dengan aturan klub_register di migrasi 5900. */
export function closedReason(e: OpenEvent, s: AdminSession, klubRegistered: boolean): string | null {
  const today = todayJakarta();
  if ((e.approval_status ?? "approved") !== "approved" || e.status !== "registration_open") return "Pendaftaran tidak dibuka";
  if (e.registration_deadline && today > e.registration_deadline) return "Pendaftaran sudah ditutup";
  if (e.starts_at && today > (e.ends_at ?? e.starts_at)) return "Event sudah lewat";
  if (e.registration_mode === "internal" && e.owner_klub_id !== s.klubId) return "Khusus atlet klub penyelenggara";
  if (e.registration_mode === "antar_klub" && !klubRegistered) return "Klub Anda belum berstatus terdaftar";
  if (viaYaapOnly(e, s)) return "Pendaftaran & pembayaran event ini lewat YAAP; atlet ber-FiDi mendaftar di sana dengan nomor FiDi";
  return null;
}

export async function fetchMyRegistrations(eventId?: string): Promise<{ rows: MyRegistration[]; error: string | null }> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("klub_registrations", eventId ? { p_event_id: eventId } : {});
  return { rows: (data ?? []) as MyRegistration[], error: error?.message ?? null };
}

export async function fetchKlubRegistered(klubId: string) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("klub").select("name, registered").eq("id", klubId).maybeSingle();
  return { name: (data?.name as string) ?? "Klub", registered: Boolean(data?.registered) };
}
