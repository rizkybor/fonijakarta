import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_HERO, type HeroSettings } from "@/lib/validations/beranda";
import { REGIONS } from "@/lib/regions";
import { DEFAULT_KALENDER, normalizeKalender, type KalenderSettings } from "@/lib/kalender";
import { DEFAULT_INSTAGRAM, normalizeInstagram, type InstagramSettings } from "@/lib/instagramTypes";

/** Pengaturan hero beranda; kembali ke bawaan bila tabel belum ada atau nilai tidak lengkap. */
export async function fetchHero(supabase: SupabaseClient): Promise<HeroSettings> {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "hero").maybeSingle();
  if (error || !data?.value) return DEFAULT_HERO;
  const v = data.value as Partial<HeroSettings>;
  const kind = v.kind === "video" || v.kind === "images" || v.kind === "youtube" ? v.kind : "youtube";
  return { kind, youtube_id: v.youtube_id ?? DEFAULT_HERO.youtube_id, video_url: v.video_url ?? null, images: Array.isArray(v.images) ? v.images.filter((x): x is string => typeof x === "string").slice(0, 5) : [] };
}

/** Wilayah yang ditampilkan di halaman publik. Kunci site_settings "regions". */
export type RegionSettings = { maps: string[]; keanggotaan: string[] };
export const DEFAULT_REGION_SETTINGS: RegionSettings = { maps: [...REGIONS], keanggotaan: [...REGIONS] };

const clean = (v: unknown, fallback: string[]) =>
  Array.isArray(v) ? (REGIONS as readonly string[]).filter((r) => v.includes(r)) : fallback;

/** Pengaturan wilayah tampil; semua wilayah bila belum diatur atau tabel belum ada. Urutan mengikuti REGIONS. */
export async function fetchRegionSettings(supabase: SupabaseClient): Promise<RegionSettings> {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "regions").maybeSingle();
  if (error || !data?.value) return DEFAULT_REGION_SETTINGS;
  const v = data.value as Partial<RegionSettings>;
  return { maps: clean(v.maps, DEFAULT_REGION_SETTINGS.maps), keanggotaan: clean(v.keanggotaan, DEFAULT_REGION_SETTINGS.keanggotaan) };
}

/** Pengaturan kalender kegiatan di /events. Kunci site_settings "kalender". */
export async function fetchKalenderSettings(supabase: SupabaseClient): Promise<KalenderSettings> {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "kalender").maybeSingle();
  if (error || !data?.value) return DEFAULT_KALENDER;
  return normalizeKalender(data.value);
}

/** Pengaturan bagian Instagram di beranda. Kunci site_settings "instagram". */
export async function fetchInstagramSettings(supabase: SupabaseClient): Promise<InstagramSettings> {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "instagram").maybeSingle();
  if (error || !data?.value) return DEFAULT_INSTAGRAM;
  return normalizeInstagram(data.value);
}
