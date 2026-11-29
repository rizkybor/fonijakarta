"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { partnerSchema, type PartnerInput } from "@/lib/validations/partner";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type PartnerFormState = FormState<PartnerInput>;

function revalidate() {
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/admin/partner");
}

export async function createPartner(_prev: PartnerFormState, formData: FormData): Promise<PartnerFormState> {
  await requirePermission("partner.manage");
  const { data, state } = parseForm(partnerSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("partners").insert(data);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  redirect("/admin/partner?saved=1");
}

export async function updatePartner(id: string, _prev: PartnerFormState, formData: FormData): Promise<PartnerFormState> {
  await requirePermission("partner.manage");
  const { data, state } = parseForm(partnerSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("partners").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };
  revalidate();
  redirect("/admin/partner?saved=1");
}

export async function deletePartner(id: string): Promise<{ error?: string }> {
  await requirePermission("partner.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("partners").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };
  revalidate();
  return {};
}
