"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";

export type LoginState = { error?: string } | undefined;

// Pembatas percobaan login per proses server: 5 gagal / 15 menit per email+IP.
// Supabase Auth punya pembatas sendiri; ini lapisan tambahan yang murah.
const attempts = new Map<string, { count: number; until: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
function throttleKey(email: string, ip: string) { return `${email.toLowerCase()}|${ip}`; }
function isBlocked(key: string) {
  const a = attempts.get(key);
  if (!a) return false;
  if (Date.now() > a.until) { attempts.delete(key); return false; }
  return a.count >= MAX_ATTEMPTS;
}
function recordFailure(key: string) {
  const a = attempts.get(key);
  if (!a || Date.now() > a.until) attempts.set(key, { count: 1, until: Date.now() + WINDOW_MS });
  else a.count += 1;
  if (attempts.size > 5000) attempts.clear();
}

const schema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
  next: z.string().optional(),
});

export async function signIn(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const { email, password, next } = parsed.data;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = throttleKey(email, ip);
  if (isBlocked(key)) {
    return { error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) {
    recordFailure(key);
    return { error: "Email atau kata sandi salah." };
  }
  attempts.delete(key);
  await supabase.rpc("log_activity", { p_action: "login", p_entity: "auth", p_entity_id: data.user.id, p_summary: `Masuk dari ${ip}` }).then(() => undefined, () => undefined);

  const { data: admin } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    return { error: "Akun ini tidak terdaftar sebagai admin." };
  }

  // Hanya izinkan redirect ke path internal admin.
  const fallback = admin.role === "klub" ? "/admin/klub-saya" : "/admin";
  const safeNext = next && /^\/admin(\/[A-Za-z0-9_\-\/?=&%.]*)?$/.test(next) ? next : null;
  const target = safeNext ?? fallback;
  redirect(target);
}

export async function signOut() {
  const supabase = await createServerSupabase();
  await supabase.rpc("log_activity", { p_action: "logout", p_entity: "auth", p_summary: "Keluar" }).then(() => undefined, () => undefined);
  await supabase.auth.signOut();
  redirect("/admin/login");
}
