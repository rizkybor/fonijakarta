"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { pointSystemSchema, type PointSystemInput } from "@/lib/validations/pointSystem";
import { parseForm, isUniqueViolation, type FormState } from "@/lib/validations/parse";

export type PointSystemFormState = FormState<PointSystemInput>;

function revalidate() {
  revalidatePath("/keanggotaan");
  revalidatePath("/keanggotaan/[clubId]", "page");
  revalidatePath("/admin/sistem-poin");
  revalidatePath("/admin/klub/[id]", "page");
  revalidatePath("/admin/klub-saya");
}

export async function createPointSystem(_prev: PointSystemFormState, formData: FormData): Promise<PointSystemFormState> {
  await requirePermission("sistem_poin.manage");
  const { data, state } = parseForm(pointSystemSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("point_systems").insert(data);
  if (error) return isUniqueViolation(error.code) ? { error: "Kode sudah dipakai.", fieldErrors: { code: "Kode sudah dipakai." } } : { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  redirect("/admin/sistem-poin?saved=1");
}

export async function updatePointSystem(id: string, _prev: PointSystemFormState, formData: FormData): Promise<PointSystemFormState> {
  await requirePermission("sistem_poin.manage");
  const { data, state } = parseForm(pointSystemSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("point_systems").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return isUniqueViolation(error.code) ? { error: "Kode sudah dipakai.", fieldErrors: { code: "Kode sudah dipakai." } } : { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Sistem poin tidak ditemukan." };
  revalidate();
  redirect("/admin/sistem-poin?saved=1");
}

/** Aktif/nonaktif tanpa menghapus data poin. */
export async function togglePointSystem(id: string, active: boolean): Promise<{ error?: string }> {
  await requirePermission("sistem_poin.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("point_systems").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };
  revalidate();
  return {};
}

/** Hapus sistem beserta seluruh nilai poinnya (cascade). */
export async function deletePointSystem(id: string): Promise<{ error?: string }> {
  await requirePermission("sistem_poin.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("point_systems").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Sistem poin tidak ditemukan." };
  revalidate();
  return {};
}
