import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_HERO, type HeroSettings } from "@/lib/validations/beranda";

/** Pengaturan hero beranda; kembali ke bawaan bila tabel belum ada atau nilai tidak lengkap. */
export async function fetchHero(supabase: SupabaseClient): Promise<HeroSettings> {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "hero").maybeSingle();
  if (error || !data?.value) return DEFAULT_HERO;
  const v = data.value as Partial<HeroSettings>;
  const kind = v.kind === "video" || v.kind === "images" || v.kind === "youtube" ? v.kind : "youtube";
  return { kind, youtube_id: v.youtube_id ?? DEFAULT_HERO.youtube_id, video_url: v.video_url ?? null, images: Array.isArray(v.images) ? v.images.filter((x): x is string => typeof x === "string").slice(0, 5) : [] };
}
