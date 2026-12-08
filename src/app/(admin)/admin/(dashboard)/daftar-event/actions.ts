"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { removeProof, uploadProof } from "@/lib/registrationProof";
import { requireKlubRegister } from "./data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type KlubRegisterState = { error?: string; ok?: string } | undefined;

const friendly = (m: string) => (/klub_register|klub_attach_proof|klub_cancel/.test(m) ? "Fitur pendaftaran belum aktif: jalankan migrasi 5900." : m);

/** Pengurus Klub mendaftarkan atlet klubnya (status menunggu konfirmasi panitia). */
export async function registerAthletes(eventId: string, _prev: KlubRegisterState, formData: FormData): Promise<KlubRegisterState> {
  await requireKlubRegister();
  if (!UUID.test(eventId)) return { error: "Event tidak valid." };
  const ids = formData.getAll("athlete").map(String).filter((v) => UUID.test(v));
  if (!ids.length) return { error: "Centang minimal satu atlet." };
  const items = ids.map((id) => ({ athlete_id: id, class: String(formData.get(`class:${id}`) ?? "").trim().toUpperCase().slice(0, 10) || null }));
  const proof = await uploadProof(eventId, formData.get("proof"));
  if (proof?.error) return { error: proof.error };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500) || null;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("klub_register", { p_event_id: eventId, p_items: items, p_proof: proof?.path ?? null, p_notes: notes });
  if (error) { await removeProof(proof?.path); return { error: friendly(error.message) }; }
  const n = Number(data ?? 0);
  if (!n) await removeProof(proof?.path);
  revalidatePath(`/admin/daftar-event/${eventId}`);
  revalidatePath("/admin/daftar-event");
  return n ? { ok: `${n} atlet didaftarkan dan menunggu konfirmasi panitia.` } : { error: "Atlet yang dipilih sudah terdaftar di event ini." };
}

export async function cancelRegistration(eventId: string, id: string): Promise<{ error?: string }> {
  await requireKlubRegister();
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("klub_cancel_registration", { p_id: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/admin/daftar-event/${eventId}`);
  return {};
}

/** Unggah bukti bayar untuk semua pendaftaran klub yang belum lunas di event ini. */
export async function attachProof(eventId: string, ids: string[], _prev: KlubRegisterState, formData: FormData): Promise<KlubRegisterState> {
  await requireKlubRegister();
  const proof = await uploadProof(eventId, formData.get("proof"));
  if (!proof) return { error: "Pilih berkas bukti bayar." };
  if (proof.error) return { error: proof.error };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("klub_attach_proof", { p_event_id: eventId, p_ids: ids.filter((v) => UUID.test(v)), p_proof: proof.path });
  if (error) { await removeProof(proof.path); return { error: friendly(error.message) }; }
  revalidatePath(`/admin/daftar-event/${eventId}`);
  return { ok: `Bukti bayar terkirim untuk ${Number(data ?? 0)} peserta. Panitia akan memeriksanya.` };
}
