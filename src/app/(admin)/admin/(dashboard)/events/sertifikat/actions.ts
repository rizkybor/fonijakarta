"use server";

import { revalidatePath } from "next/cache";
import { hasPermission, requireRole } from "@/lib/auth/admin";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getCertDefaults, prepareCertImage, uploadCertImage, type CertDefaults } from "@/lib/certAssets";
import { removeSignatureFiles } from "@/lib/certSigners";

export type CertSettingsState = { error?: string; saved?: boolean } | undefined;

/** Simpan tanda tangan Ketua Umum & stempel (hanya Pengurus Provinsi dengan events.manage). */
export async function saveCertSettings(_prev: CertSettingsState, fd: FormData): Promise<CertSettingsState> {
  const session = await requireRole("superadmin", "admin");
  if (!hasPermission(session, "events.manage")) return { error: "Anda tidak berwenang mengubah pengaturan sertifikat." };
  const cur = await getCertDefaults();
  const next: CertDefaults = {
    signer: { name: String(fd.get("signer_name") ?? "").trim().slice(0, 80), title: String(fd.get("signer_title") ?? "").trim().slice(0, 100), signature: cur.signer.signature },
    stamp: cur.stamp,
  };
  const uploaded: string[] = [], obsolete: string[] = [];
  try {
    for (const kind of ["signature", "stamp"] as const) {
      const old = kind === "signature" ? cur.signer.signature : cur.stamp;
      const file = fd.get(kind);
      let path = fd.get(`${kind}_remove`) === "on" ? null : old;
      if (file instanceof File && file.size > 0) {
        path = await uploadCertImage(await prepareCertImage(file));
        uploaded.push(path);
      }
      if (old && old !== path) obsolete.push(old);
      if (kind === "signature") next.signer.signature = path; else next.stamp = path;
    }
  } catch (e) {
    await removeSignatureFiles(uploaded);
    return { error: e instanceof Error ? e.message : "Gagal mengunggah gambar." };
  }
  if (next.signer.signature && !next.signer.name) { await removeSignatureFiles(uploaded); return { error: "Isi nama penanda tangan." }; }
  // site_settings ditulis lewat server (izin dicek di atas); kebijakan RLS tabel ini hanya untuk kunci lain.
  const { error } = await createAdminSupabase().from("site_settings").upsert({ key: "sertifikat", value: next }, { onConflict: "key" });
  if (error) { await removeSignatureFiles(uploaded); return { error: `Gagal menyimpan: ${error.message}` }; }
  await removeSignatureFiles(obsolete);
  revalidatePath("/admin/events/sertifikat");
  return { saved: true };
}
