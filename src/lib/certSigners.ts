import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";
import type { CertSigner } from "@/lib/validations/events";

/**
 * Penanda tangan sertifikat event (maks 2). Gambar tanda tangan disimpan di bucket privat "dokumen" folder ttd/
 * (diunggah server, tidak pernah publik) dan hanya dibaca saat membuat PDF sertifikat.
 * Path lama hanya boleh dipertahankan bila memang milik event ini (mencegah merujuk berkas dokumen lain).
 */
const SIG_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg" };
const SIG_MAX = 1_048_576;
export const SIG_PATH = /^ttd\/[0-9a-f-]{36}\.(png|jpg)$/;

export async function readSigners(formData: FormData, previous: CertSigner[] | null | undefined): Promise<{ signers: CertSigner[]; error?: string; uploaded: string[] }> {
  const prev = (previous ?? []).filter((s) => s && typeof s === "object");
  const uploaded: string[] = [];
  const signers: CertSigner[] = [];
  for (const i of [0, 1]) {
    const name = String(formData.get(`cert_signer_name_${i}`) ?? "").trim().slice(0, 80);
    const title = String(formData.get(`cert_signer_title_${i}`) ?? "").trim().slice(0, 100);
    const remove = formData.get(`cert_signer_sig_remove_${i}`) === "on";
    const keep = String(formData.get(`cert_signer_sig_keep_${i}`) ?? "");
    let signature = !remove && SIG_PATH.test(keep) && prev.some((p) => p.signature === keep) ? keep : null;
    const file = formData.get(`cert_signer_sig_${i}`);
    if (file instanceof File && file.size > 0) {
      const ext = SIG_TYPES[file.type];
      if (!ext) return { signers: [], uploaded, error: "Tanda tangan harus gambar PNG atau JPG." };
      if (file.size > SIG_MAX) return { signers: [], uploaded, error: "Gambar tanda tangan maksimal 1 MB." };
      const path = `ttd/${crypto.randomUUID()}.${ext}`;
      const { error } = await createAdminSupabase().storage.from("dokumen").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
      if (error) return { signers: [], uploaded, error: `Gagal mengunggah tanda tangan: ${error.message}` };
      uploaded.push(path);
      signature = path;
    }
    if (name || title) signers.push({ name, title, signature });
  }
  return { signers, uploaded };
}

/** Hapus berkas tanda tangan yang tidak dipakai lagi (gagal simpan, atau diganti). */
export async function removeSignatureFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p && SIG_PATH.test(p)));
  if (list.length) await createAdminSupabase().storage.from("dokumen").remove(list).catch(() => undefined);
}

export async function loadSignatureImage(path: string | null): Promise<{ bytes: Uint8Array; png: boolean } | null> {
  if (!path || !SIG_PATH.test(path)) return null;
  const { data } = await createAdminSupabase().storage.from("dokumen").download(path);
  if (!data) return null;
  return { bytes: new Uint8Array(await data.arrayBuffer()), png: path.endsWith(".png") };
}
