import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

/**
 * Klien service role: melewati RLS dan bisa mengelola user Auth.
 * HANYA untuk Server Action yang sudah memeriksa kewenangan (mis. requireAccountScope + can_manage_account).
 * Env SUPABASE_SERVICE_ROLE_KEY tidak boleh berawalan NEXT_PUBLIC_.
 */
export function createAdminSupabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diset di server. Fitur buat akun / reset sandi butuh key ini.");
  }
  return createClient(supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${key}` } },
  });
}

/** Kata sandi acak 14 karakter yang mudah disalin (tanpa karakter ambigu). */
export function generatePassword(length = 14) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
