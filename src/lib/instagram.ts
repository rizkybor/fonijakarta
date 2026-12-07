import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";
import type { InstagramFeed, InstagramPost, InstagramProfile } from "@/lib/instagramTypes";

/**
 * Integrasi Instagram (Instagram API with Instagram Login, akun Profesional).
 *  - Token disimpan di tabel privat integration_tokens (service role saja), tidak pernah dikirim ke browser.
 *  - Data profil & postingan di-cache 1 jam (tag "instagram"); disegarkan saat pengaturan/token diubah.
 *  - Token berlaku 60 hari, diperpanjang otomatis oleh cron /api/cron/instagram.
 */
const GRAPH = "https://graph.instagram.com";
export const IG_TAG = "instagram";
const PROFILE_FIELDS = "user_id,username,name,biography,profile_picture_url,followers_count,follows_count,media_count";
const MEDIA_FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";

export type TokenRow = {
  provider: string; access_token: string; account_id: string | null; username: string | null;
  expires_at: string | null; refreshed_at: string; last_error: string | null; updated_at: string;
};

/** Baris token Instagram; null bila belum terhubung atau migrasi 5200 belum dijalankan. */
export async function getInstagramToken(): Promise<TokenRow | null> {
  try {
    const { data, error } = await createAdminSupabase().from("integration_tokens").select("*").eq("provider", "instagram").maybeSingle();
    if (error) return null;
    return (data as TokenRow | null) ?? null;
  } catch {
    return null;
  }
}

type GraphError = { error?: { message?: string; code?: number } };
async function graph<T>(path: string, token: string, params: Record<string, string>, cache: RequestInit & { next?: { revalidate?: number; tags?: string[] } }): Promise<T> {
  const qs = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${GRAPH}${path}?${qs}`, cache);
  const json = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `Instagram API ${res.status}`);
  return json;
}

const toProfile = (p: Record<string, unknown>): InstagramProfile => ({
  id: String(p.user_id ?? p.id ?? ""),
  username: String(p.username ?? ""),
  name: (p.name as string) || null,
  biography: (p.biography as string) || null,
  picture: (p.profile_picture_url as string) || null,
  followers: Number(p.followers_count ?? 0),
  following: Number(p.follows_count ?? 0),
  posts: Number(p.media_count ?? 0),
});
const toPost = (m: Record<string, unknown>): InstagramPost => ({
  id: String(m.id),
  caption: (m.caption as string) || null,
  type: (m.media_type as InstagramPost["type"]) ?? "IMAGE",
  image: ((m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) as string) || (m.thumbnail_url as string) || null,
  permalink: String(m.permalink ?? ""),
  timestamp: String(m.timestamp ?? ""),
  likes: m.like_count == null ? null : Number(m.like_count),
  comments: m.comments_count == null ? null : Number(m.comments_count),
});

/** Profil + postingan terbaru untuk beranda (cache 1 jam). null bila belum terhubung atau API gagal. */
export async function fetchInstagramFeed(count: number): Promise<InstagramFeed | null> {
  const token = await getInstagramToken();
  if (!token) return null;
  const cache = { next: { revalidate: 3600, tags: [IG_TAG] } };
  try {
    const [p, media] = await Promise.all([
      graph<Record<string, unknown>>("/me", token.access_token, { fields: PROFILE_FIELDS }, cache),
      graph<{ data?: Record<string, unknown>[] }>("/me/media", token.access_token, { fields: MEDIA_FIELDS, limit: String(Math.min(Math.max(count, 1), 12)) }, cache),
    ]);
    return { profile: toProfile(p), posts: (media.data ?? []).map(toPost).filter((x) => x.image && x.permalink) };
  } catch (e) {
    console.error("Instagram feed gagal:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Cek token baru (tanpa cache): kembalikan profil bila valid. */
export async function verifyInstagramToken(token: string): Promise<InstagramProfile> {
  return toProfile(await graph<Record<string, unknown>>("/me", token, { fields: PROFILE_FIELDS }, { cache: "no-store" }));
}

/** Perpanjang token long-lived (harus berumur ≥ 24 jam dan belum kedaluwarsa). */
export async function refreshInstagramToken(token: string): Promise<{ access_token: string; expires_in: number }> {
  return graph<{ access_token: string; expires_in: number }>("/refresh_access_token", token, { grant_type: "ig_refresh_token" }, { cache: "no-store" });
}

/** Simpan/ganti token (service role). */
export async function saveInstagramToken(row: { access_token: string; account_id: string; username: string; expires_in?: number; updated_by?: string | null }) {
  const now = new Date();
  const expires = new Date(now.getTime() + (row.expires_in ?? 60 * 86400) * 1000);
  const { error } = await createAdminSupabase().from("integration_tokens").upsert({
    provider: "instagram", access_token: row.access_token, account_id: row.account_id, username: row.username,
    expires_at: expires.toISOString(), refreshed_at: now.toISOString(), last_error: null, updated_at: now.toISOString(),
    ...(row.updated_by !== undefined ? { updated_by: row.updated_by } : {}),
  }, { onConflict: "provider" });
  if (error) throw new Error(/integration_tokens/.test(error.message) ? `${error.message}. Jalankan migrasi 20261207005200_integration_tokens.sql.` : error.message);
}

export async function markInstagramError(message: string) {
  await createAdminSupabase().from("integration_tokens").update({ last_error: message.slice(0, 300), updated_at: new Date().toISOString() }).eq("provider", "instagram");
}

export async function deleteInstagramToken() {
  const { error } = await createAdminSupabase().from("integration_tokens").delete().eq("provider", "instagram");
  if (error) throw new Error(error.message);
}

/** Sisa hari sampai token kedaluwarsa (dihitung di server). */
export const daysUntil = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : null);
