"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { likePattern } from "@/lib/paging";
import { categorySchema, delegationSchema, normalizeTime, resultSchema, type DelegationInput, type ResultInput } from "@/lib/validations/delegasi";

export type DelegationFormState = FormState<DelegationInput>;
export type ResultFormState = FormState<ResultInput>;

function revalidate(id?: string) {
  revalidatePath("/admin/delegasi");
  if (id) revalidatePath(`/admin/delegasi/${id}`);
}

export async function createDelegation(_prev: DelegationFormState, formData: FormData): Promise<DelegationFormState> {
  await requirePermission("delegasi.manage");
  const { data, state } = parseForm(delegationSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("delegations").insert(data).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate(row.id);
  redirect(`/admin/delegasi/${row.id}?saved=1`);
}

export async function updateDelegation(id: string, _prev: DelegationFormState, formData: FormData): Promise<DelegationFormState> {
  await requirePermission("delegasi.manage");
  const { data, state } = parseForm(delegationSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("delegations").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Delegasi tidak ditemukan." };
  revalidate(id);
  redirect(`/admin/delegasi/${id}?saved=1`);
}

/** Ubah status cepat dari halaman detail: Draf (buka kunci) → Final (kunci daftar) → Selesai (kunci hasil). */
export async function setDelegationStatus(id: string, status: "draft" | "final" | "completed"): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("delegations").update({ status }).eq("id", id).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Delegasi tidak ditemukan." };
  revalidate(id);
  return {};
}

export async function deleteDelegation(id: string): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("delegations").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Delegasi tidak ditemukan." };
  revalidate();
  return {};
}

// ---------- kategori ----------
export async function addCategory(delegationId: string, formData: FormData): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  const { data, state } = parseForm(categorySchema, formData);
  if (!data) return { error: state?.fieldErrors ? Object.values(state.fieldErrors)[0] : state?.error };
  const supabase = await createServerSupabase();
  const { count } = await supabase.from("delegation_categories").select("id", { count: "exact", head: true }).eq("delegation_id", delegationId);
  const { error } = await supabase.from("delegation_categories").insert({ ...data, delegation_id: delegationId, sort_order: (count ?? 0) + 1 });
  if (error) return { error: error.code === "23505" ? "Kategori dengan kelas itu sudah ada." : error.message };
  revalidate(delegationId);
  return {};
}

export async function deleteCategory(delegationId: string, categoryId: string): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("delegation_categories").delete().eq("id", categoryId).eq("delegation_id", delegationId);
  if (error) return { error: error.message };
  revalidate(delegationId);
  return {};
}

// ---------- atlet ----------
export type AthleteHit = { id: string; name: string; gender: string; class: string; photo: string | null; klub: { name: string; region: string } | null };

export async function searchAthletes(q: string): Promise<AthleteHit[]> {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  // Hanya atlet Aktif dari klub berstatus terdaftar (aturan yang sama ditegakkan trigger migrasi 7300).
  let query = supabase.from("athletes").select("id, name, gender, class, photo, klub!inner(name, region, registered)")
    .eq("status", "active").eq("klub.registered", true).order("name").limit(20);
  if (q.trim()) query = query.ilike("name", likePattern(q));
  const { data } = await query;
  return (data ?? []) as unknown as AthleteHit[];
}

export async function addAthlete(delegationId: string, categoryId: string, athleteId: string): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  if (!/^[0-9a-f-]{36}$/i.test(categoryId)) return { error: "Pilih kategori lomba dulu." };
  if (!/^[0-9a-f-]{36}$/i.test(athleteId)) return { error: "Atlet tidak valid." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("delegation_athletes").insert({ delegation_id: delegationId, category_id: categoryId, athlete_id: athleteId });
  if (error) return { error: error.code === "23505" ? "Atlet sudah terdaftar di kategori ini." : error.message };
  revalidate(delegationId);
  return {};
}

export async function removeAthlete(delegationId: string, rowId: string): Promise<{ error?: string }> {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("delegation_athletes").delete().eq("id", rowId).eq("delegation_id", delegationId);
  if (error) return { error: error.message };
  revalidate(delegationId);
  return {};
}

export async function saveResult(delegationId: string, rowId: string, _prev: ResultFormState, formData: FormData): Promise<ResultFormState> {
  await requirePermission("delegasi.manage");
  const { data, state } = parseForm(resultSchema, formData);
  if (!data) return state;
  if (data.result_status === "finish" && !data.result_time && !data.result_rank) return { error: "Isi waktu atau peringkat untuk status Finish." };
  const supabase = await createServerSupabase();
  const payload = {
    result_status: data.result_status,
    result_time: data.result_status === "finish" ? normalizeTime(data.result_time) : null,
    result_rank: data.result_status === "finish" ? data.result_rank : null,
    bib: data.bib, notes: data.notes,
  };
  const { error } = await supabase.from("delegation_athletes").update(payload).eq("id", rowId).eq("delegation_id", delegationId);
  if (error) return { error: error.message };
  revalidate(delegationId);
  return { ok: true } as ResultFormState & { ok: boolean };
}
