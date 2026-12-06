import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";

/** nextNomor[kategori][tahun] = nomor urut berikutnya (angka terbesar + 1). */
export async function fetchNextNomor(): Promise<Record<string, Record<string, number>>> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("surat").select("kategori, nomor, tahun");
  const out: Record<string, Record<string, number>> = {};
  for (const r of (data ?? []) as { kategori: string; nomor: string; tahun: number | null }[]) {
    const n = parseInt(r.nomor, 10); if (Number.isNaN(n) || !r.tahun) continue;
    const y = String(r.tahun); out[r.kategori] ??= {};
    out[r.kategori][y] = Math.max(out[r.kategori][y] ?? 1, n + 1);
  }
  return out;
}
