import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";

export type AccountLabel = { user_id: string; email: string; role: string; region: string | null; klub_name: string | null };

/** Label akun (email/peran) untuk sekumpulan user_id. RPC account_labels (migrasi 2200); gagal → peta kosong. */
export async function fetchAccountLabels(ids: (string | null | undefined)[]): Promise<Map<string, AccountLabel>> {
  const unique = Array.from(new Set(ids.filter((x): x is string => Boolean(x))));
  const map = new Map<string, AccountLabel>();
  if (unique.length === 0) return map;
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("account_labels", { p_ids: unique.slice(0, 200) });
  for (const row of (data ?? []) as AccountLabel[]) map.set(row.user_id, row);
  return map;
}

export function labelOf(map: Map<string, AccountLabel>, id: string | null | undefined, fallback = "sistem"): string {
  if (!id) return fallback;
  const l = map.get(id);
  // Peta kosong berarti RPC belum tersedia (migrasi 2200) → tampilkan tanda strip, bukan "akun terhapus".
  if (!l) return map.size === 0 ? "–" : "akun terhapus";
  const scope = l.klub_name ?? l.region;
  return scope ? `${l.email} (${scope})` : l.email;
}

export type StatusEvent = { id: number; entity: string; entity_id: string; status: string; actor: string | null; note: string | null; created_at: string };

/** Riwayat status untuk satu atau banyak entitas. Butuh migrasi 2000; gagal → []. */
export async function fetchStatusHistory(entity: "change_requests" | "submissions" | "reports", ids: string[]): Promise<StatusEvent[]> {
  if (ids.length === 0) return [];
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("status_history").select("*").eq("entity", entity).in("entity_id", ids).order("id");
  return (data ?? []) as StatusEvent[];
}
