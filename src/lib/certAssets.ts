import "server-only";

import sharp from "sharp";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { SIG_PATH } from "@/lib/certSigners";

/**
 * Pengaturan sertifikat Pengprov (site_settings key "sertifikat"):
 *   signer = penanda tangan bawaan (Ketua Umum FONI DKI) + gambar tanda tangan
 *   stamp  = gambar stempel FONI DKI
 * Berkas gambar disimpan di bucket privat "dokumen" folder ttd/ (tidak pernah publik), sama dengan tanda tangan event.
 * Event memakainya bila events.cert_default_signer / events.cert_stamp aktif (migrasi 8000; hanya Pengprov yang mengatur).
 */
export type CertDefaults = { signer: { name: string; title: string; signature: string | null }; stamp: string | null };
export const EMPTY_CERT_DEFAULTS: CertDefaults = { signer: { name: "", title: "", signature: null }, stamp: null };
export const CERT_ASSET_MAX = 3 * 1024 * 1024;

export function normalizeCertDefaults(v: unknown): CertDefaults {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = (o.signer && typeof o.signer === "object" ? o.signer : {}) as Record<string, unknown>;
  const path = (p: unknown) => (typeof p === "string" && SIG_PATH.test(p) ? p : null);
  return {
    signer: { name: String(s.name ?? "").slice(0, 80), title: String(s.title ?? "").slice(0, 100), signature: path(s.signature) },
    stamp: path(o.stamp),
  };
}

export async function getCertDefaults(): Promise<CertDefaults> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("site_settings").select("value").eq("key", "sertifikat").maybeSingle();
  return normalizeCertDefaults(data?.value);
}

/**
 * Rapikan gambar sebelum disimpan: putar sesuai EXIF, buang tepi kosong, perkecil (maks 900 px), simpan PNG.
 * Gambar tanpa transparansi (mis. JPG hasil pindai) dibuat transparan: latar terang dihapus agar tidak berkotak di sertifikat.
 */
export async function prepareCertImage(file: File): Promise<Buffer> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Gambar harus PNG, JPG, atau WebP.");
  if (file.size > CERT_ASSET_MAX) throw new Error("Gambar maksimal 3 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  const base = sharp(input).rotate();
  const meta = await base.metadata();
  let img = base.ensureAlpha();
  if (!meta.hasAlpha) {
    // Latar terang → transparan: alpha = 255 − kecerahan (dipertegas), warna tinta dipertahankan.
    const { data, info } = await base.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.alloc(info.width * info.height * 4);
    for (let i = 0, j = 0; i < data.length; i += info.channels, j += 4) {
      const r = data[i], g = data[i + 1] ?? r, b = data[i + 2] ?? r;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      out[j] = r; out[j + 1] = g; out[j + 2] = b;
      out[j + 3] = Math.max(0, Math.min(255, Math.round((235 - lum) * 2.2)));
    }
    img = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
  }
  const trimmed = await img.png().toBuffer().then((b) => sharp(b).trim({ threshold: 10 }).toBuffer().catch(() => b));
  return sharp(trimmed).resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9, palette: false }).toBuffer();
}

export async function uploadCertImage(png: Buffer): Promise<string> {
  const path = `ttd/${crypto.randomUUID()}.png`;
  const { error } = await createAdminSupabase().storage.from("dokumen").upload(path, png, { contentType: "image/png" });
  if (error) throw new Error(`Gagal mengunggah gambar: ${error.message}`);
  return path;
}
