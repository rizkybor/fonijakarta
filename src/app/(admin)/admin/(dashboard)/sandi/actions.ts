"use server";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseUrl, supabaseAnonKey } from "@/lib/supabase/env";
import { parseForm, type FormState } from "@/lib/validations/parse";

const schema = z.object({
  current: z.string().min(1, "Masukkan kata sandi saat ini."),
  password: z.string().min(8, "Minimal 8 karakter.").max(72, "Maksimal 72 karakter.").regex(/[A-Za-z]/, "Harus memuat huruf.").regex(/\d/, "Harus memuat angka."),
  confirm: z.string().min(1, "Ulangi kata sandi baru."),
}).refine((d) => d.password === d.confirm, { message: "Kata sandi baru dan ulangannya tidak sama.", path: ["confirm"] })
  .refine((d) => d.password !== d.current, { message: "Kata sandi baru harus berbeda dari yang lama.", path: ["password"] });

export type PasswordFormState = FormState<z.infer<typeof schema>> | { ok: true };

// Pembatas percobaan sandi lama: 5 salah / 15 menit per akun (lapisan tambahan di atas pembatas Supabase Auth)
const attempts = new Map<string, { count: number; until: number }>();
const MAX_ATTEMPTS = 5, WINDOW_MS = 15 * 60 * 1000;
const blocked = (k: string) => { const a = attempts.get(k); if (!a) return false; if (Date.now() > a.until) { attempts.delete(k); return false; } return a.count >= MAX_ATTEMPTS; };
const fail = (k: string) => { const a = attempts.get(k); if (!a || Date.now() > a.until) attempts.set(k, { count: 1, until: Date.now() + WINDOW_MS }); else a.count += 1; if (attempts.size > 5000) attempts.clear(); };

function friendly(message: string) {
  if (/weak|pwned|leaked|compromised/i.test(message)) return "Kata sandi ini terlalu lemah atau pernah bocor di internet. Gunakan kombinasi lain.";
  if (/same.*password|different from the old/i.test(message)) return "Kata sandi baru harus berbeda dari yang lama.";
  if (/reauthentication|nonce/i.test(message)) return "Supabase meminta autentikasi ulang. Keluar lalu masuk kembali, kemudian coba lagi.";
  return message;
}

/**
 * Ubah kata sandi akun yang sedang login (semua peran).
 * 1) verifikasi sandi lama dengan klien terpisah (sesi lokal saja, tidak menyentuh cookie),
 * 2) perbarui sandi lewat sesi saat ini, 3) cabut sesi di perangkat lain, 4) catat ke riwayat aktivitas.
 */
export async function changePassword(_prev: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
  const session = await requireAdmin();
  const { data, state } = parseForm(schema, formData);
  if (!data) return state;

  const key = session.userId;
  if (blocked(key)) return { error: "Terlalu banyak percobaan kata sandi salah. Coba lagi dalam 15 menit." };

  const probe = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: verifyErr } = await probe.auth.signInWithPassword({ email: session.email, password: data.current });
  if (verifyErr) { fail(key); return { error: "Kata sandi saat ini salah.", fieldErrors: { current: "Kata sandi saat ini salah." } }; }
  // PENTING: scope "local" hanya mengakhiri sesi verifikasi ini. Bawaan "global" akan mencabut semua sesi akun.
  await probe.auth.signOut({ scope: "local" }).catch(() => {});
  attempts.delete(key);

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return { error: `Gagal mengubah kata sandi: ${friendly(error.message)}` };

  // Keluarkan perangkat lain yang mungkin masih memakai sandi lama; sesi ini tetap aktif.
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  await supabase.rpc("log_activity", { p_action: "password_change", p_entity: "auth", p_summary: "Mengubah kata sandi sendiri" });
  return { ok: true };
}
