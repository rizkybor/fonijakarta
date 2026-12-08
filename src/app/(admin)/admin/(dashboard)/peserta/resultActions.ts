"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { requirePeserta } from "./data";

export type ResultInput = { id: string; rank: number | null; time: string | null; status: string | null; points: Record<string, number | null> };

const friendly = (m: string) => (/save_event_results|publish_event_results|unpublish_event_results/.test(m) ? "Fitur hasil belum aktif: jalankan migrasi 6000." : m);
function refresh(eventId: string) {
  revalidatePath(`/admin/peserta/${eventId}/hasil`);
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
}

/** Simpan hasil (peringkat, waktu, status, poin). Bila hasil sudah terbit, koreksi poin langsung diterapkan. */
export async function saveResults(eventId: string, rows: ResultInput[]): Promise<{ error?: string; saved?: number }> {
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("save_event_results", { p_event_id: eventId, p_rows: rows.slice(0, 5000) });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return { saved: Number(data ?? 0) };
}

export async function publishResults(eventId: string): Promise<{ error?: string; certs?: number }> {
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("publish_event_results", { p_event_id: eventId });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return { certs: Number(data ?? 0) };
}

export async function unpublishResults(eventId: string): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("unpublish_event_results", { p_event_id: eventId });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return {};
}
