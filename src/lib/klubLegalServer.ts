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
