"use server";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseUrl, supabaseAnonKey } from "@/lib/supabase/env";
import { parseForm, type FormState } from "@/lib/validations/parse";

const schema = z.object({
  current: z.string().min(1, "Masukkan kata sandi saat ini."),
  password: z.string().min(8, "Minimal 8 karakter.").max(72).regex(/[A-Za-z]/, "Harus memuat huruf.").regex(/\d/, "Harus memuat angka."),
  confirm: z.string().min(1, "Ulangi kata sandi baru."),
}).refine((d) => d.password === d.confirm, { message: "Kata sandi baru dan ulangannya tidak sama.", path: ["confirm"] })
  .refine((d) => d.password !== d.current, { message: "Kata sandi baru harus berbeda dari yang lama.", path: ["password"] });

export type PasswordFormState = FormState<z.infer<typeof schema>> | { ok: true };

/** Ubah kata sandi akun yang sedang login: verifikasi sandi lama, lalu auth.updateUser. */
export async function changePassword(_prev: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
  const session = await requireAdmin();
  const { data, state } = parseForm(schema, formData);
  if (!data) return state;

  // Verifikasi sandi lama dengan klien terpisah agar cookie sesi saat ini tidak tersentuh
  const probe = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: verifyErr } = await probe.auth.signInWithPassword({ email: session.email, password: data.current });
  if (verifyErr) return { error: "Kata sandi saat ini salah.", fieldErrors: { current: "Kata sandi saat ini salah." } };
  await probe.auth.signOut().catch(() => {});

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return { error: `Gagal mengubah kata sandi: ${error.message}` };
  return { ok: true };
}
