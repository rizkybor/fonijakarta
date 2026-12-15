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

// ---------- Instagram (token di tabel privat integration_tokens; pengaturan di site_settings "instagram") ----------
export type IgState = { error?: string; ok?: string } | undefined;

async function revalidateIg() {
  const { revalidateTag } = await import("next/cache");
  const { IG_TAG } = await import("@/lib/instagram");
  revalidateTag(IG_TAG, { expire: 0 });
  revalidatePath("/"); revalidatePath("/admin/beranda");
}

export async function saveInstagramSettings(_prev: IgState, fd: FormData): Promise<IgState> {
  const session = await requirePermission("beranda.manage");
  const { normalizeInstagram } = await import("@/lib/instagramTypes");
  const value = normalizeInstagram({
    enabled: fd.get("enabled") === "on",
    title: String(fd.get("title") ?? ""),
    description: String(fd.get("description") ?? ""),
    count: Number(fd.get("count")),
    handle: String(fd.get("handle") ?? ""),
  });
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("site_settings").upsert({ key: "instagram", value, updated_by: session.userId }, { onConflict: "key" });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await revalidateIg();
  return { ok: "Pengaturan Instagram disimpan." };
}

/** Hubungkan akun: token dari Meta (IGAA… Instagram Login, atau EAA… Business Login + ID akun) diverifikasi dulu ke API. */
export async function connectInstagram(_prev: IgState, fd: FormData): Promise<IgState> {
  const session = await requirePermission("beranda.manage");
  const token = String(fd.get("token") ?? "").trim().replace(/\s+/g, "");
  if (token.length < 40) return { error: "Token tidak valid. Salin access token lengkap dari dasbor Meta (diawali IGAA… atau EAA…)." };
  const { verifyInstagramToken, refreshInstagramToken, saveInstagramToken, isFacebookToken } = await import("@/lib/instagram");
  const fb = isFacebookToken(token);
  const accountId = String(fd.get("account_id") ?? "").trim();
  if (fb && !/^\d{10,20}$/.test(accountId)) return { error: "Token EAA… membutuhkan ID akun Instagram (angka, mis. 1784…). Lihat di halaman API setup Meta, di samping nama akun." };
  let profile;
  try { profile = await verifyInstagramToken(token, fb ? accountId : undefined); }
  catch (e) { return { error: `Token ditolak Instagram: ${e instanceof Error ? e.message : "tidak diketahui"}` }; }
  // Token pendek (1 jam) tidak bisa diperpanjang di sini; coba perpanjang agar masa berlaku jelas, abaikan bila belum 24 jam.
  let access = token, expiresIn: number | null | undefined = fb ? null : undefined;
  if (!fb) { try { const r = await refreshInstagramToken(token); access = r.access_token; expiresIn = r.expires_in; } catch { /* token baru dibuat: perpanjangan dilakukan cron */ } }
  try { await saveInstagramToken({ access_token: access, account_id: profile.id, username: profile.username, expires_in: expiresIn, updated_by: session.userId }); }
  catch (e) { return { error: `Gagal menyimpan token: ${e instanceof Error ? e.message : ""}` }; }
  await revalidateIg();
  return { ok: `Terhubung ke @${profile.username} (${profile.followers.toLocaleString("id-ID")} pengikut).` };
}

export async function disconnectInstagram(): Promise<{ error?: string }> {
  await requirePermission("beranda.manage");
  const { deleteInstagramToken } = await import("@/lib/instagram");
  try { await deleteInstagramToken(); } catch (e) { return { error: e instanceof Error ? e.message : "Gagal memutus" }; }
  await revalidateIg();
  return {};
}

/** Segarkan data (hapus cache 1 jam) dan perpanjang token sekarang. */
export async function refreshInstagramNow(): Promise<{ error?: string; ok?: string }> {
  await requirePermission("beranda.manage");
  const { getInstagramToken, refreshInstagramToken, saveInstagramToken, markInstagramError, isFacebookToken } = await import("@/lib/instagram");
  const row = await getInstagramToken();
  if (!row) return { error: "Akun Instagram belum terhubung." };
  let note = "Data Instagram disegarkan.";
  if (isFacebookToken(row.access_token)) { await revalidateIg(); return { ok: note }; }
  try {
    const r = await refreshInstagramToken(row.access_token);
    await saveInstagramToken({ access_token: r.access_token, account_id: row.account_id ?? "", username: row.username ?? "", expires_in: r.expires_in });
    note += " Token diperpanjang 60 hari.";
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (!/24 hours|24 jam/i.test(msg)) await markInstagramError(msg);
    note += " Token belum bisa diperpanjang (token harus berumur minimal 24 jam).";
  }
  await revalidateIg();
  return { ok: note };
}
