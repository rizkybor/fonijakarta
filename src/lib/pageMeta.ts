import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Metadata (title, description, Open Graph, Twitter) untuk halaman indeks situs.
 * Gambar OG dibuat oleh route /og/[section] (bukan opengraph-image.tsx di folder, karena file itu
 * akan menimpa gambar OG halaman anak seperti artikel berita dan detail event).
 */
export const SECTIONS = {
  keanggotaan: {
    path: "/keanggotaan",
    title: "Keanggotaan: Klub Orienteering & Tenaga Ahli",
    description: "Direktori resmi klub orienteering dan tenaga ahli (mapper, course planner, event adviser) di DKI Jakarta. Lihat profil klub, atlet, dan status sertifikasi dari FONI DKI Jakarta.",
    label: "Keanggotaan",
    headline: "Klub & Tenaga Ahli",
    tagline: "Direktori klub orienteering dan tenaga ahli di DKI Jakarta",
  },
  maps: {
    path: "/maps",
    title: "Galeri Peta Orienteering DKI Jakarta",
    description: "Koleksi peta orienteering di wilayah DKI Jakarta, lengkap dengan skala, interval kontur, dan lokasi. Dikelola resmi oleh FONI Pengprov DKI Jakarta.",
    label: "Galeri Peta",
    headline: "Peta Orienteering di Wilayah DKI Jakarta",
    tagline: "Peta teknikal lengkap dengan skala, interval kontur, dan lokasi",
  },
  events: {
    path: "/events",
    title: "Jadwal Event & Kompetisi Orienteering",
    description: "Kalender event, latihan bersama, dan kejuaraan orienteering di DKI Jakarta, lengkap dengan hasil lomba. Informasi resmi dari FONI Pengprov DKI Jakarta.",
    label: "Event",
    headline: "Event & Kompetisi",
    tagline: "Jadwal, latihan bersama, kejuaraan, dan hasil lomba",
  },
  berita: {
    path: "/berita",
    title: "Berita & Kabar Orienteering Jakarta",
    description: "Berita terbaru seputar orienteering di DKI Jakarta: kegiatan, prestasi atlet, pengumuman, dan liputan event dari FONI Pengprov DKI Jakarta.",
    label: "Berita",
    headline: "Berita Terbaru",
    tagline: "Kegiatan, prestasi atlet, pengumuman, dan liputan event",
  },
  galeri: {
    path: "/galeri",
    title: "Galeri Kegiatan & Prestasi Orienteering",
    description: "Dokumentasi foto kegiatan orienteering FONI DKI Jakarta: kejuaraan, latihan, workshop, mini event, dan prestasi atlet DKI Jakarta.",
    label: "Galeri",
    headline: "Galeri Kegiatan",
    tagline: "Kejuaraan, latihan, workshop, mini event, dan prestasi",
  },
  profil: {
    path: "/profil",
    title: "Profil & Susunan Pengurus",
    description: "Profil Federasi Orienteering Nasional Indonesia (FONI) Pengprov DKI Jakarta dan susunan pengurus masa bakti 2026–2031.",
    label: "Profil",
    headline: "Profil & Pengurus",
    tagline: "Susunan pengurus FONI DKI Jakarta masa bakti 2026–2031",
  },
} as const;

export type SectionKey = keyof typeof SECTIONS;
export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];

/** Naikkan bila desain gambar OG berubah, agar WhatsApp/Facebook mengambil ulang. */
const OG_VERSION = 6;

export function sectionMetadata(key: SectionKey): Metadata {
  const s = SECTIONS[key];
  const url = `${SITE_URL}${s.path}`;
  const ogTitle = `${s.title} | FONI DKI Jakarta`;
  const image = { url: `${SITE_URL}/og/${key}?v=${OG_VERSION}`, width: 1200, height: 630, alt: `${s.headline} · FONI DKI Jakarta` };
  return {
    title: s.title, // template root menambah " | FONI Pengprov DKI Jakarta"
    description: s.description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, locale: "id_ID", siteName: "FONI Pengprov DKI Jakarta", title: ogTitle, description: s.description, images: [image] },
    twitter: { card: "summary_large_image", title: ogTitle, description: s.description, images: [image.url] },
  };
}
