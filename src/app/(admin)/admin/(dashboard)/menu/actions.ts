"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { MENU_KEYS } from "@/lib/siteMenu";

export type MenuFormState = { ok?: true; error?: string } | undefined;

/** Simpan menu situs yang aktif (site_settings "menu"). Kotak yang dicentang = aktif. */
export async function saveMenuSettings(_prev: MenuFormState, formData: FormData): Promise<MenuFormState> {
  const session = await requirePermission("menu.manage");
  const on = formData.getAll("menu").map(String);
  const value = Object.fromEntries(MENU_KEYS.map((k) => [k, on.includes(k)]));
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("site_settings").upsert({ key: "menu", value, updated_by: session.userId }, { onConflict: "key" });
  if (error) {
    if (/row-level security|permission/i.test(error.message)) return { error: "Penyimpanan ditolak database. Jalankan migrasi 20261205004100_menu_situs.sql di Supabase terlebih dahulu." };
    return { error: `Gagal menyimpan: ${error.message}` };
  }
  // Navbar & footer ada di layout situs: segarkan seluruh halaman publik
  revalidatePath("/", "layout");
  revalidatePath("/admin/menu");
  return { ok: true };
}
