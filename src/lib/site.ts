/**
 * Alamat kanonis situs. Domain tanpa "www" dialihkan (307) ke "www", jadi semua URL meta
 * (og:url, og:image, canonical, sitemap, QR FIDI) memakai "www" agar crawler WhatsApp/Facebook
 * tidak perlu mengikuti pengalihan.
 */
export const SITE_URL = "https://www.fonijakarta.web.id";

/** Email resmi FONI DKI Jakarta (tujuan permintaan akses peta bila peta tidak punya email kontak). */
export const ORG_EMAIL = "fonijakarta@gmail.com";
