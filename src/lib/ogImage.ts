import { SITE_URL } from "@/lib/site";

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;

/**
 * URL gambar pratinjau tautan (WhatsApp/Facebook/X) untuk gambar di storage situs:
 * dipotong 1200×630, JPEG ±100 KB, di-cache CDN. Gambar asli yang besar (mis. PNG 2,6 MB)
 * sering diabaikan WhatsApp. Gambar dari luar storage dikembalikan apa adanya.
 */
export function ogImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (!src.startsWith(STORAGE)) return src;
  return `${SITE_URL}/og/img?u=${encodeURIComponent(src)}`;
}
