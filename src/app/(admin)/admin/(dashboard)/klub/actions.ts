"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { regionScope, assertRegion, requirePermission, assertOwner, type AdminSession } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteFormSchema, klubSchema, splitAthleteInput, type AthleteInput, type KlubInput } from "@/lib/validations/klub";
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

async function assertKlubInScope(session: AdminSession, klubId: string, mustOwn = false) {
  if (!regionScope(session)) return;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("klub").select("region, created_by").eq("id", klubId).maybeSingle();
  assertRegion(session, data?.region ?? null);
  if (mustOwn) assertOwner(session, data?.created_by);
}

/** Cabang hanya boleh mengubah/menghapus atlet yang dibuatnya sendiri. */
async function assertAthleteOwner(session: AdminSession, athleteId: string) {
  if (!regionScope(session)) return;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("athletes").select("created_by").eq("id", athleteId).maybeSingle();
  assertOwner(session, data?.created_by);
}

// ---------- Klub ----------

export async function createKlub(_prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  const session = await requirePermission("klub.manage");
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
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, id, true);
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
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, id, true);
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

/** Simpan data diri atlet (tabel athlete_profiles). Diabaikan bila migrasi 1900 belum ada. */
async function saveAthleteProfile(athleteId: string, profile: Record<string, unknown>) {
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("athlete_profiles").upsert({ athlete_id: athleteId, ...profile }, { onConflict: "athlete_id" });
  return error ? error.message : null;
}

export async function createAthlete(klubId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);

  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const { data: row, error } = await supabase.from("athletes").insert({ ...base, klub_id: klubId }).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  const perr = await saveAthletePoints(row.id, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };
  const prerr = await saveAthleteProfile(row.id, profile);
  if (prerr) return { error: `Atlet tersimpan, tapi data diri gagal: ${prerr}` };

  revalidateKlub(klubId); revalidatePath("/admin/atlet");
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function updateAthlete(klubId: string, athleteId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  await assertAthleteOwner(session, athleteId);
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);

  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const { data: row, error } = await supabase
    .from("athletes").update(base).eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };
  const perr = await saveAthletePoints(athleteId, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };
  const prerr = await saveAthleteProfile(athleteId, profile);
  if (prerr) return { error: `Atlet tersimpan, tapi data diri gagal: ${prerr}` };

  revalidateKlub(klubId); revalidatePath("/admin/atlet");
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function deleteAthlete(klubId: string, athleteId: string): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  await assertAthleteOwner(session, athleteId);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase
    .from("athletes").delete().eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };

  revalidateKlub(klubId);
  return {};
}

export async function loadMoreKlub(filters: import("./data").KlubFilters, page: number) {
  const session = await requirePermission("klub.manage");
  const { fetchKlub, fetchKlubAccounts, renderKlubRows } = await import("./data");
  const accounts = await fetchKlubAccounts();
  const { rows, hasMore } = await fetchKlub(filters, page, regionScope(session), accounts);
  return { rows: renderKlubRows(rows, page, accounts, session.role, session.userId), hasMore };
}
