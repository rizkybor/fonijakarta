"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, regionScope, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteSchema, klubSchema, type AthleteInput, type KlubInput } from "@/lib/validations/klub";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { fetchActivePointSystems, readPointsFromForm } from "@/lib/points";

export type KlubFormState = FormState<KlubInput>;
export type AthleteFormState = FormState<AthleteInput>;

function revalidateKlub(klubId?: string) {
  revalidatePath("/");
  revalidatePath("/keanggotaan");
  if (klubId) revalidatePath(`/keanggotaan/${klubId}`);
  revalidatePath("/admin/klub");
  if (klubId) revalidatePath(`/admin/klub/${klubId}`);
}

async function assertKlubInScope(session: Awaited<ReturnType<typeof requireRole>>, klubId: string) {
  if (!regionScope(session)) return;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("klub").select("region").eq("id", klubId).maybeSingle();
  assertRegion(session, data?.region ?? null);
}

// ---------- Klub ----------

export async function createKlub(_prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").insert(data).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateKlub(row.id);
  redirect(`/admin/klub/${row.id}?saved=1`);
}

export async function updateKlub(id: string, _prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  const session = await requireRole("superadmin", "admin", "cabang");
  await assertKlubInScope(session, id);
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };

  revalidateKlub(id);
  redirect("/admin/klub?saved=1");
}

/** Menghapus klub ikut menghapus atletnya (ON DELETE CASCADE). */
export async function deleteKlub(id: string): Promise<{ error?: string }> {
  const session = await requireRole("superadmin", "admin", "cabang");
  await assertKlubInScope(session, id);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };

  revalidateKlub(id);
  return {};
}

// ---------- Atlet ----------

/** Simpan poin atlet untuk sistem aktif (upsert per sistem). RLS: can_edit_athlete(). */
async function saveAthletePoints(athleteId: string, points: Record<string, number>) {
  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const rows = systems.map((s) => ({ athlete_id: athleteId, system_id: s.id, points: points[s.code] ?? 0 }));
  if (rows.length === 0) return null;
  const { error } = await supabase.from("athlete_points").upsert(rows, { onConflict: "athlete_id,system_id" });
  return error ? error.message : null;
}

export async function createAthlete(klubId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requireRole("superadmin", "admin", "cabang");
  await assertKlubInScope(session, klubId);
  const { data, state } = parseForm(athleteSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const { data: row, error } = await supabase.from("athletes").insert({ ...data, klub_id: klubId }).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  const perr = await saveAthletePoints(row.id, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };

  revalidateKlub(klubId);
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function updateAthlete(klubId: string, athleteId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requireRole("superadmin", "admin", "cabang");
  await assertKlubInScope(session, klubId);
  const { data, state } = parseForm(athleteSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const { data: row, error } = await supabase
    .from("athletes").update(data).eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };
  const perr = await saveAthletePoints(athleteId, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };

  revalidateKlub(klubId);
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function deleteAthlete(klubId: string, athleteId: string): Promise<{ error?: string }> {
  const session = await requireRole("superadmin", "admin", "cabang");
  await assertKlubInScope(session, klubId);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase
    .from("athletes").delete().eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };

  revalidateKlub(klubId);
  return {};
}

export async function loadMoreKlub(filters: import("./data").KlubFilters, page: number) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { fetchKlub, renderKlubRows } = await import("./data");
  const { rows, hasMore } = await fetchKlub(filters, page, regionScope(session));
  return { rows: renderKlubRows(rows, page), hasMore };
}
