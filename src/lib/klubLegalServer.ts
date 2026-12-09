import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LegalDoc } from "@/lib/klubLegal";

/** Daftar dokumen legalitas + tautan sementara (1 jam). null = tabel belum ada (migrasi 6400 belum dijalankan). */
export async function fetchLegalDocs(supabase: SupabaseClient, klubId: string): Promise<LegalDoc[] | null> {
  const { data, error } = await supabase.from("klub_legal_docs").select("id, path, name, size, mime, created_at").eq("klub_id", klubId).order("created_at");
  if (error) return null;
  const rows = (data ?? []) as { id: string; path: string; name: string; size: number; mime: string; created_at: string }[];
  if (!rows.length) return [];
  const { data: signed } = await supabase.storage.from("dokumen").createSignedUrls(rows.map((r) => r.path), 3600);
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return rows.map(({ path, ...r }) => ({ ...r, url: urlOf.get(path) ?? null }));
}

/** Id klub yang sudah punya ≥1 dokumen legalitas (untuk filter Sudah/Belum). null = tabel belum ada. */
export async function fetchLegalKlubIds(supabase: SupabaseClient): Promise<string[] | null> {
  const { data, error } = await supabase.from("klub_legal_docs").select("klub_id");
  if (error) return null;
  return Array.from(new Set((data ?? []).map((r) => r.klub_id as string)));
}

/** Filter legalitas ("1" sudah, "0" belum) → daftar id + mode in/not-in; null = tidak difilter. */
export function legalIdFilter(legal: string | undefined, ids: string[] | null): { include: boolean; ids: string[] } | null {
  if (!ids || (legal !== "1" && legal !== "0")) return null;
  return { include: legal === "1", ids: ids.length ? ids : legal === "1" ? ["00000000-0000-0000-0000-000000000000"] : [] };
}
