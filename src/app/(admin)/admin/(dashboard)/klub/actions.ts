"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteSchema, klubSchema, type AthleteInput, type KlubInput } from "@/lib/validations/klub";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type KlubFormState = FormState<KlubInput>;
export type AthleteFormState = FormState<AthleteInput>;

function revalidateKlub(klubId?: string) {
  revalidatePath("/");
  revalidatePath("/keanggotaan");
  if (klubId) revalidatePath(`/keanggotaan/${klubId}`);
  revalidatePath("/admin/klub");
  if (klubId) revalidatePath(`/admin/klub/${klubId}`);
}

// ---------- Klub ----------

export async function createKlub(_prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  await requireAdmin();
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").insert(data).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateKlub(row.id);
  redirect(`/admin/klub/${row.id}?saved=1`);
}

export async function updateKlub(id: string, _prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  await requireAdmin();
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };

  revalidateKlub(id);
  redirect("/admin/klub?saved=1");
}

/** Menghapus klub ikut menghapus atletnya (ON DELETE CASCADE). */
export async function deleteKlub(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };

  revalidateKlub(id);
  return {};
}

// ---------- Atlet ----------

export async function createAthlete(klubId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  await requireAdmin();
  const { data, state } = parseForm(athleteSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("athletes").insert({ ...data, klub_id: klubId });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateKlub(klubId);
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function updateAthlete(klubId: string, athleteId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  await requireAdmin();
  const { data, state } = parseForm(athleteSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase
    .from("athletes").update(data).eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };

  revalidateKlub(klubId);
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function deleteAthlete(klubId: string, athleteId: string): Promise<{ error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase
    .from("athletes").delete().eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };

  revalidateKlub(klubId);
  return {};
}
