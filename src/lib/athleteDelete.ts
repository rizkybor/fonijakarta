import "server-only";
import type { createServerSupabase } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

/** Pesan untuk atlet yang tidak bisa dihapus karena sudah punya riwayat (trigger migrasi 6200). */
export const ATHLETE_HISTORY_MSG =
  "Atlet ini sudah pernah ikut event atau delegasi, jadi tidak bisa dihapus. Ubah statusnya menjadi Nonaktif agar nomor FiDi dan riwayatnya tetap tersimpan.";
export const KLUB_HISTORY_MSG =
  "Klub tidak bisa dihapus karena ada atlet yang sudah pernah ikut event atau delegasi. Nonaktifkan atletnya, atau ubah klub menjadi tidak terdaftar.";

export const isHistoryBlock = (message?: string | null) => Boolean(message && message.includes("ATHLETE_HAS_HISTORY"));

/** true bila atlet pernah tercatat di event/delegasi. null bila fungsi belum ada (migrasi 6200 belum dijalankan). */
export async function athleteHasHistory(supabase: Supabase, athleteId: string): Promise<boolean | null> {
  const { data, error } = await supabase.rpc("athlete_has_history", { p_id: athleteId });
  if (error) return null;
  return Boolean(data);
}
