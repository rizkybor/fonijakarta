import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";
import { FILE_ACCEPT, FILE_MAX_BYTES, FILE_MAX_COUNT } from "@/lib/validations/submission";

export type ClientFile = { path: string; name: string; size: number; mime: string };

/**
 * Verifikasi daftar lampiran dari klien terhadap isi folder di Storage (bucket dokumen):
 * hanya objek yang benar-benar ada di <prefix>/<folder>/, ≤ 1,5 MB, tipe yang diizinkan.
 */
export async function verifyFolderFiles(prefix: string, folder: string, raw: string | undefined, max = FILE_MAX_COUNT): Promise<{ files: ClientFile[]; error?: string }> {
  let wanted: ClientFile[] = [];
  try { wanted = raw ? (JSON.parse(raw) as ClientFile[]) : []; } catch { return { files: [], error: "Daftar lampiran tidak valid." }; }
  if (wanted.length > max) return { files: [], error: `Maksimal ${max} lampiran.` };
  if (wanted.length === 0) return { files: [] };
  const supabase = await createServerSupabase();
  const { data: objects, error } = await supabase.storage.from("dokumen").list(`${prefix}/${folder}`, { limit: 100 });
  if (error) return { files: [], error: `Gagal memeriksa lampiran: ${error.message}` };
  const byName = new Map((objects ?? []).map((o) => [o.name, o]));
  const files: ClientFile[] = [];
  for (const w of wanted) {
    const base = w.path.split("/").pop() ?? "";
    const obj = byName.get(base);
    if (!obj || w.path !== `${prefix}/${folder}/${base}`) return { files: [], error: `Lampiran ${w.name} tidak ditemukan di penyimpanan.` };
    const size = Number(obj.metadata?.size ?? w.size), mime = String(obj.metadata?.mimetype ?? w.mime);
    if (size > FILE_MAX_BYTES) return { files: [], error: `Lampiran ${w.name} melebihi 1,5 MB.` };
    if (!FILE_ACCEPT[mime]) return { files: [], error: `Lampiran ${w.name}: tipe ${mime} tidak diizinkan.` };
    files.push({ path: w.path, name: String(w.name).slice(0, 120) || base, size, mime });
  }
  return { files };
}

/** Hapus semua objek dalam folder (dipanggil setelah baris induk dihapus). */
export async function removeFolder(prefix: string, folder: string) {
  const supabase = await createServerSupabase();
  const { data: objs } = await supabase.storage.from("dokumen").list(`${prefix}/${folder}`);
  if (objs?.length) await supabase.storage.from("dokumen").remove(objs.map((o) => `${prefix}/${folder}/${o.name}`));
}
