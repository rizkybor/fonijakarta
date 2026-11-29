"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { sdmSchema, type SdmInput } from "@/lib/validations/sdm";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type SdmFormState = FormState<SdmInput>;

function revalidateSdm() {
  revalidatePath("/keanggotaan");
  revalidatePath("/admin/sdm");
}

export async function createSdm(_prev: SdmFormState, formData: FormData): Promise<SdmFormState> {
  await requireAdmin();
  const { data, state } = parseForm(sdmSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("sdm_tersertifikasi").insert(data);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateSdm();
  redirect("/admin/sdm?saved=1");
}

export async function updateSdm(id: string, _prev: SdmFormState, formData: FormData): Promise<SdmFormState> {
  await requireAdmin();
  const { data, state } = parseForm(sdmSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("sdm_tersertifikasi").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };

  revalidateSdm();
  redirect("/admin/sdm?saved=1");
}

export async function deleteSdm(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("sdm_tersertifikasi").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };

  revalidateSdm();
  return {};
}
