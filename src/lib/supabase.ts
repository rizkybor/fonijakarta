import { createClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * Klien anon tanpa sesi. Dipakai halaman publik (hanya SELECT lewat RLS).
 * Untuk area admin gunakan createServerSupabase() / createBrowserSupabase().
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
