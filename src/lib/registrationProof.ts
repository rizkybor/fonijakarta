import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Bukti bayar pendaftaran event (migrasi 5900): bucket privat "dokumen", folder pendaftaran/<eventId>/.
 * Diunggah lewat server (service role) setelah kewenangan/aturan diperiksa, sehingga pendaftar publik
 * tidak perlu akses Storage. Dibuka panitia lewat signed URL.
 */
export const PROOF_MAX_BYTES = 1_572_864; // 1,5 MB (batas bucket dokumen)
export const PROOF_ACCEPT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const PROOF_ACCEPT_ATTR = Object.keys(PROOF_ACCEPT).join(",");

/** null bila tidak ada file; { error } bila file tidak valid / gagal unggah. */
export async function uploadProof(eventId: string, file: FormDataEntryValue | null): Promise<{ path?: string; error?: string } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return { error: "Event tidak valid." };
  const ext = PROOF_ACCEPT[file.type];
  if (!ext) return { error: "Bukti bayar harus PDF, JPG, PNG, atau WEBP." };
  if (file.size > PROOF_MAX_BYTES) return { error: "Bukti bayar maksimal 1,5 MB." };
  const path = `pendaftaran/${eventId}/${crypto.randomUUID()}.${ext}`;
  const admin = createAdminSupabase();
  const { error } = await admin.storage.from("dokumen").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) return { error: `Gagal mengunggah bukti bayar: ${error.message}` };
  return { path };
}

/** Hapus bukti yang terlanjur diunggah bila pendaftaran gagal disimpan. */
export async function removeProof(path: string | undefined) {
  if (!path) return;
  await createAdminSupabase().storage.from("dokumen").remove([path]).catch(() => undefined);
}

export async function proofSignedUrl(path: string) {
  const { data } = await createAdminSupabase().storage.from("dokumen").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}
