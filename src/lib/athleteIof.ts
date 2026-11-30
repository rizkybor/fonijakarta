import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";

/** Pesan galat bila IOF ID sudah dipakai atlet lain; null bila kosong atau bebas. */
export async function iofIdTaken(iofId: string | null | undefined, exceptAthleteId?: string): Promise<string | null> {
  if (!iofId) return null;
  const supabase = await createServerSupabase();
  let q = supabase.from("athletes").select("name, klub(name)").eq("iof_id", iofId).limit(1);
  if (exceptAthleteId) q = q.neq("id", exceptAthleteId);
  const { data } = await q;
  const hit = data?.[0] as { name: string; klub: { name: string } | null } | undefined;
  return hit ? `IOF ID ${iofId} sudah dipakai ${hit.name}${hit.klub?.name ? ` (${hit.klub.name})` : ""}.` : null;
}

/** Pesan galat simpan atlet yang ramah (unik IOF ID, cek format). */
export function athleteSaveError(error: { code?: string; message: string }) {
  if (error.code === "23505" && error.message.includes("iof_id")) return "IOF ID sudah dipakai atlet lain.";
  if (error.code === "23514" && error.message.includes("iof_id")) return "IOF ID hanya angka, contoh 33336.";
  if (/column .*iof_id/.test(error.message)) return "Kolom IOF ID belum ada di database. Jalankan migrasi 20261201003200_athlete_iof_id.sql.";
  return `Gagal menyimpan: ${error.message}`;
}
