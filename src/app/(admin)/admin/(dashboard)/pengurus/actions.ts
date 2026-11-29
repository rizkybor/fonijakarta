"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { pengurusSchema, type PengurusInput } from "@/lib/validations/pengurus";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type PengurusFormState = FormState<PengurusInput>;

function revalidate() {
  revalidatePath("/profil");
  revalidatePath("/admin/pengurus");
}

export async function createPengurus(_prev: PengurusFormState, formData: FormData): Promise<PengurusFormState> {
  await requirePermission("pengurus.manage");
  const { data, state } = parseForm(pengurusSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("pengurus").insert(data);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  redirect("/admin/pengurus?saved=1");
}

export async function updatePengurus(id: string, _prev: PengurusFormState, formData: FormData): Promise<PengurusFormState> {
  await requirePermission("pengurus.manage");
  const { data, state } = parseForm(pengurusSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("pengurus").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };
  revalidate();
  redirect("/admin/pengurus?saved=1");
}

export async function deletePengurus(id: string): Promise<{ error?: string }> {
  await requirePermission("pengurus.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("pengurus").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };
  revalidate();
  return {};
}
