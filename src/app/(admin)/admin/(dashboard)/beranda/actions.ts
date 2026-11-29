"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { heroSchema, toHeroSettings, type HeroInput } from "@/lib/validations/beranda";

export type HeroFormState = FormState<HeroInput> | { ok: true };

export async function saveHero(_prev: HeroFormState, formData: FormData): Promise<HeroFormState> {
  const session = await requirePermission("beranda.manage");
  const { data, state } = parseForm(heroSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("site_settings").upsert({ key: "hero", value: toHeroSettings(data), updated_by: session.userId }, { onConflict: "key" });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidatePath("/"); revalidatePath("/admin/beranda");
  return { ok: true };
}
