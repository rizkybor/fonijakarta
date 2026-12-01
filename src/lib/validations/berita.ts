import { z } from "zod";
import { checkbox, optionalText, optionalUrl } from "./parse";

export const BERITA_CATEGORIES = [
  "Organisasi", "Prestasi", "Pelatihan", "Event", "Sosialisasi", "Pemetaan", "Kegiatan",
] as const;

export const beritaSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(200, "Judul maksimal 200 karakter."),
  slug: z
    .string()
    .trim()
    .min(3, "Slug minimal 3 karakter.")
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  excerpt: z.string().trim().min(20, "Ringkasan minimal 20 karakter.").max(500, "Ringkasan maksimal 500 karakter."),
  content: z.string().trim().min(1, "Isi berita wajib diisi."),
  category: z.string().trim().min(2, "Kategori wajib diisi.").max(50),
  image: z.string().trim().url("Gambar utama wajib diunggah."),
  image_credit: optionalText(140),
  meta_description: optionalText(300),
  image_credit_url: optionalUrl(),
  featured: checkbox(),
  is_published: checkbox(),
  published_at: z
    .string()
    .trim()
    .min(1, "Tanggal terbit wajib diisi.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Tanggal terbit tidak valid."),
});

export type BeritaInput = z.infer<typeof beritaSchema>;

export type Berita = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string | null;
  category: string;
  image: string;
  image_credit?: string | null;
  meta_description?: string | null;
  image_credit_url?: string | null;
  featured: boolean;
  is_published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
};
