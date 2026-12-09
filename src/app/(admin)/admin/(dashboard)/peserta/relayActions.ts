"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { requirePeserta } from "./data";

export type RelayInput = { teamId: string | null; name: string; category: string; bib: string; members: string[] };

const clean = (m: string) =>
  /relay_team|save_relay|delete_relay|schema cache|does not exist/i.test(m)
    ? "Fitur relay belum aktif. Jalankan migrasi 20261210007200_relay_teams.sql terlebih dahulu."
    : m.replace(/^.*?ERROR:\s*/i, "").trim();

/** Simpan tim relay (baru / ubah). Validasi lengkap di RPC save_relay_team (migrasi 7200). */
export async function saveRelayTeam(eventId: string, input: RelayInput): Promise<{ error?: string; id?: string }> {
  await requirePeserta("manage", eventId);
  const name = input.name.trim();
  if (!name) return { error: "Isi nama tim." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("save_relay_team", {
    p_event_id: eventId,
    p_team_id: input.teamId,
    p_name: name,
    p_category: input.category.trim() || null,
    p_members: input.members,
    p_bib: input.bib.trim() || null,
  });
  if (error) return { error: clean(error.message) };
  revalidatePath(`/admin/peserta/${eventId}/relay`);
  return { id: data as string };
}

export async function deleteRelayTeam(eventId: string, teamId: string): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("delete_relay_team", { p_team_id: teamId });
  if (error) return { error: clean(error.message) };
  revalidatePath(`/admin/peserta/${eventId}/relay`);
  return {};
}
