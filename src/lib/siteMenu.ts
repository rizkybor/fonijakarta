import { cache } from "react";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";

/**
 * Menu situs publik yang bisa diaktifkan/nonaktifkan dari SISDAT (menu Menu situs, hak menu.manage).
 * Disimpan di site_settings kunci "menu" sebagai { <key>: boolean }. Beranda selalu aktif.
 * Menu nonaktif: hilang dari navbar, footer, sitemap, dan halaman (beserta subhalamannya) menjadi 404.
 */
export const SITE_MENU = [
  { key: "profil", label: "Profil", href: "/profil", desc: "Sejarah organisasi dan struktur kepengurusan." },
  { key: "berita", label: "Berita", href: "/berita", desc: "Daftar dan detail berita, serta bagian Berita Terbaru di beranda." },
  { key: "events", label: "Event", href: "/events", desc: "Kalender kegiatan, kegiatan mendatang, detail dan hasil lomba, serta bagian Kegiatan Mendatang di beranda." },
  { key: "galeri", label: "Galeri", href: "/galeri", desc: "Album foto kegiatan dan prestasi." },
  { key: "maps", label: "Galeri Peta", href: "/maps", desc: "Peta orienteering per wilayah." },
  { key: "keanggotaan", label: "Keanggotaan", href: "/keanggotaan", desc: "Direktori klub dan tenaga ahli beserta halaman profil setiap klub." },
  { key: "contact", label: "Hubungi Kami", href: "/contact", desc: "Tombol Hubungi Kami di navigasi dan halaman kontak." },
] as const;

export type MenuKey = (typeof SITE_MENU)[number]["key"];
export type MenuSettings = Record<MenuKey, boolean>;
export const MENU_KEYS = SITE_MENU.map((m) => m.key) as MenuKey[];
export const DEFAULT_MENU = Object.fromEntries(MENU_KEYS.map((k) => [k, true])) as MenuSettings;

/** Menu dianggap aktif kecuali tersimpan tepat false (aman untuk menu baru yang belum pernah diatur). */
export function normalizeMenu(v: unknown): MenuSettings {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return Object.fromEntries(MENU_KEYS.map((k) => [k, o[k] !== false])) as MenuSettings;
}

/** Sekali per permintaan (React cache); semua menu aktif bila tabel/kunci belum ada. */
export const fetchMenuSettings = cache(async (): Promise<MenuSettings> => {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "menu").maybeSingle();
  if (error || !data?.value) return DEFAULT_MENU;
  return normalizeMenu(data.value);
});

/** Dipakai layout tiap bagian situs: 404 bila menunya dinonaktifkan. */
export async function requireMenu(key: MenuKey) {
  if (!(await fetchMenuSettings())[key]) notFound();
}

/** Kunci menu untuk sebuah href navigasi (undefined = selalu tampil, mis. Beranda). */
export const menuKeyOf = (href: string): MenuKey | undefined => SITE_MENU.find((m) => m.href === href)?.key;
