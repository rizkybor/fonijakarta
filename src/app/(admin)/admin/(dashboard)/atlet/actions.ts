"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/admin";
import { fetchKlubMissing } from "@/lib/klubProfile";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems } from "@/lib/points";
import type { Page } from "@/components/admin/InfiniteTable";
import { fetchRecap, renderRecapRows, type AtletFilters } from "./data";

export async function loadMoreRecap(filters: AtletFilters, page: number): Promise<Page> {
  const session = await requirePermission("atlet.view");
  const supabase = await createServerSupabase();
  const [res, systems] = await Promise.all([fetchRecap(filters, page, session), fetchActivePointSystems(supabase)]);
  return { rows: renderRecapRows(res.rows, page, systems, session.role !== "cabang", session.role !== "klub"), hasMore: res.hasMore };
}

/**
 * Pindahkan atlet ke klub lain (mutasi). Provinsi: semua klub. Cabang: klub asal & tujuan di wilayahnya
 * (ditegakkan juga oleh RPC transfer_athlete, migrasi 7800), dan klub tujuan harus berprofil lengkap.
 */
export async function transferAthlete(athleteId: string, toKlubId: string, note: string): Promise<{ error?: string; ok?: string }> {
  const session = await requirePermission("klub.manage");
  if (session.role === "klub") return { error: "Akun klub tidak dapat memindahkan atlet." };
  const UUID = /^[0-9a-f-]{36}$/i;
  if (!UUID.test(athleteId) || !UUID.test(toKlubId)) return { error: "Data tidak valid." };
  const supabase = await createServerSupabase();
  const { data: to } = await supabase.from("klub").select("id, name, region").eq("id", toKlubId).maybeSingle();
  if (!to) return { error: "Klub tujuan tidak ditemukan." };
  if (session.role === "cabang") {
    if (to.region !== session.region) return { error: `Klub tujuan harus di wilayah ${session.region}.` };
    const missing = await fetchKlubMissing(supabase, toKlubId);
    if (missing.length) return { error: `Profil klub ${to.name} belum lengkap, jadi belum bisa menerima atlet. Lengkapi dulu: ${missing.join(", ")}.` };
  }
  const { error } = await supabase.rpc("transfer_athlete", { p_athlete_id: athleteId, p_to_klub_id: toKlubId, p_note: note.trim().slice(0, 300) || null });
  if (error) return { error: /transfer_athlete/.test(error.message) && /not find|does not exist/i.test(error.message) ? "Fitur pindah klub belum aktif: jalankan migrasi 7800." : error.message };
  revalidatePath(`/admin/atlet/${athleteId}`); revalidatePath("/admin/atlet"); revalidatePath("/admin/klub", "layout"); revalidatePath("/keanggotaan", "layout");
  return { ok: `Atlet dipindahkan ke ${to.name}.` };
}
