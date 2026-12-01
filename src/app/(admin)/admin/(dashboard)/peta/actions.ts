"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { regionScope, assertRegion, requirePermission, assertOwner } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { petaSchema, type PetaInput } from "@/lib/validations/peta";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { optimizeMapImage } from "@/lib/optimizeMapImage";

export type PetaFormState = FormState<PetaInput>;

const saveError = (msg: string) =>
  /mappers|latest_year/.test(msg) ? "Kolom riwayat mapper belum ada di database. Jalankan migrasi 20261201003300_peta_mappers.sql." : `Gagal menyimpan: ${msg}`;

function revalidatePeta() {
  revalidatePath("/");
  revalidatePath("/maps");
  revalidatePath("/admin/peta");
}

export async function createPeta(_prev: PetaFormState, formData: FormData): Promise<PetaFormState> {
  const session = await requirePermission("peta.manage");
  const { data, state } = parseForm(petaSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  data.image = await optimizeMapImage(supabase, data.image);
  const { error } = await supabase.from("galeripeta").insert(data);
  if (error) return { error: saveError(error.message) };

  revalidatePeta();
  redirect("/admin/peta?saved=1");
}

export async function updatePeta(id: string, _prev: PetaFormState, formData: FormData): Promise<PetaFormState> {
  const session = await requirePermission("peta.manage");
  const { data, state } = parseForm(petaSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("galeripeta").select("region, created_by").eq("id", id).maybeSingle();
  if (existing) { assertRegion(session, existing.region); assertOwner(session, existing.created_by); }
  data.image = await optimizeMapImage(supabase, data.image);
  const { data: row, error } = await supabase.from("galeripeta").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: saveError(error.message) };
  if (!row) return { error: "Peta tidak ditemukan." };

  revalidatePeta();
  redirect("/admin/peta?saved=1");
}

export async function deletePeta(id: string): Promise<{ error?: string }> {
  const session = await requirePermission("peta.manage");
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("galeripeta").select("region, created_by").eq("id", id).maybeSingle();
  if (existing) { assertRegion(session, existing.region); assertOwner(session, existing.created_by); }
  const { data: row, error } = await supabase.from("galeripeta").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Peta tidak ditemukan." };

  revalidatePeta();
  return {};
}

export async function loadMorePeta(filters: import("./data").PetaFilters, page: number) {
  const session = await requirePermission("peta.manage");
  const { fetchPeta, renderPetaRows } = await import("./data");
  const { rows, hasMore } = await fetchPeta(filters, page, regionScope(session));
  return { rows: renderPetaRows(rows, page, { role: session.role, userId: session.userId }), hasMore };
}
