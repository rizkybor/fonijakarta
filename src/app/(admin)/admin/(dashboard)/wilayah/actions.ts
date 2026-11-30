"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { REGIONS } from "@/lib/regions";

export type RegionFormState = { ok?: true; error?: string } | undefined;

/** Simpan wilayah yang tampil di /maps dan /keanggotaan. */
export async function saveRegionSettings(_prev: RegionFormState, formData: FormData): Promise<RegionFormState> {
  const session = await requirePermission("beranda.manage");
  const pick = (k: string) => (REGIONS as readonly string[]).filter((r) => formData.getAll(k).includes(r));
  const value = { maps: pick("maps"), keanggotaan: pick("keanggotaan") };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("site_settings").upsert({ key: "regions", value, updated_by: session.userId }, { onConflict: "key" });
  if (error) return { error: /site_settings/.test(error.message) ? "Tabel pengaturan situs belum ada. Jalankan migrasi 2700 di Supabase terlebih dahulu." : `Gagal menyimpan: ${error.message}` };
  // Path literal tanpa "type"; halaman detail klub lewat pola rute + "page"
  revalidatePath("/maps"); revalidatePath("/keanggotaan"); revalidatePath("/keanggotaan/[clubId]", "page"); revalidatePath("/"); revalidatePath("/admin/wilayah");
  return { ok: true };
}
