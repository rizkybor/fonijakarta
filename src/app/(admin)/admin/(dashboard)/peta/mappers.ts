import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Nama tenaga ahli berperan Mapper (saran isian riwayat mapper peta). */
export async function fetchMapperNames(supabase: SupabaseClient): Promise<string[]> {
  const { data } = await supabase.from("sdm_tersertifikasi").select("name").eq("role", "mapper").order("name").limit(300);
  return [...new Set((data ?? []).map((r: { name: string }) => r.name))];
}
