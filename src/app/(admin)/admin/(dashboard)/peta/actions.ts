"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { petaSchema, type PetaInput } from "@/lib/validations/peta";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type PetaFormState = FormState<PetaInput>;

function revalidatePeta() {
  revalidatePath("/");
  revalidatePath("/maps");
  revalidatePath("/admin/peta");
}

export async function createPeta(_prev: PetaFormState, formData: FormData): Promise<PetaFormState> {
  await requireAdmin();
  const { data, state } = parseForm(petaSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("galeripeta").insert(data);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidatePeta();
  redirect("/admin/peta?saved=1");
}

export async function updatePeta(id: string, _prev: PetaFormState, formData: FormData): Promise<PetaFormState> {
  await requireAdmin();
  const { data, state } = parseForm(petaSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("galeripeta").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Peta tidak ditemukan." };

  revalidatePeta();
  redirect("/admin/peta?saved=1");
}

export async function deletePeta(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("galeripeta").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Peta tidak ditemukan." };

  revalidatePeta();
  return {};
}
