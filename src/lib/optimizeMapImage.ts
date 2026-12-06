import "server-only";

import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";

const THRESHOLD = 400 * 1024;
const MAX_SIDE = 4000;

/**
 * Perkecil gambar peta yang baru diunggah ke media/maps/ tanpa menurunkan kualitas yang terlihat.
 * - PNG/WebP/GIF: WebP near-lossless (garis & warna simbol peta tetap tajam; uji: PSNR 53–60 dB, ±50% lebih kecil)
 * - JPEG: dibiarkan (kompres ulang JPEG menurunkan kualitas), kecuali sangat besar (>1,5 MB) → mozjpeg q88
 * - Sisi terpanjang dibatasi 4000 px. Bila hasil tidak lebih kecil ≥10%, URL asli dipakai.
 * Mengembalikan URL baru (atau URL asli bila tidak perlu / gagal). Kegagalan tidak menggagalkan simpan peta.
 */
export async function optimizeMapImage(supabase: SupabaseClient, url: string): Promise<string> {
  const m = url.match(/\/storage\/v1\/object\/public\/media\/(maps\/[^?#]+)$/);
  if (!m) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const input = Buffer.from(await res.arrayBuffer());
    if (input.length <= THRESHOLD) return url;
    const meta = await sharp(input, { failOn: "none" }).metadata();
    let pipeline = sharp(input, { failOn: "none" }).rotate();
    if ((meta.width ?? 0) > MAX_SIDE || (meta.height ?? 0) > MAX_SIDE) pipeline = pipeline.resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true });
    let out: Buffer, ext: string, type: string;
    if (meta.format === "jpeg") {
      if (input.length <= 1.5 * 1024 * 1024) return url;
      out = await pipeline.jpeg({ quality: 88, mozjpeg: true }).toBuffer(); ext = "jpg"; type = "image/jpeg";
    } else {
      out = await pipeline.webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer(); ext = "webp"; type = "image/webp";
    }
    if (out.length >= input.length * 0.9) return url;
    const path = `maps/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("media").upload(path, out, { contentType: type, cacheControl: "31536000", upsert: false });
    if (error) return url;
    await supabase.storage.from("media").remove([decodeURIComponent(m[1])]).catch(() => undefined);
    return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
  } catch {
    return url;
  }
}
