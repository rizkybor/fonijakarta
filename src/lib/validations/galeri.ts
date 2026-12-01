import { z } from "zod";
import { checkbox, optionalText } from "./parse";
import { GALERI_KIND_VALUES } from "@/lib/galeri";

const photo = z.object({
  url: z.string().trim().url("URL foto tidak valid."),
  caption: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(200).nullable().optional()),
});

export const galeriSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(140),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung.").max(90),
  kind: z.enum(GALERI_KIND_VALUES, { message: "Pilih jenis kegiatan." }),
  is_prestasi: checkbox(),
  achievement: optionalText(140),
  event_date: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable()),
  location: optionalText(140),
  description: optionalText(2000),
  cover: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().url().nullable()),
  photos: z.preprocess((v) => {
    if (typeof v !== "string" || !v.trim()) return [];
    try { return JSON.parse(v); } catch { return v; }
  }, z.array(photo, { message: "Daftar foto tidak valid." }).max(120, "Maksimal 120 foto per kegiatan.")),
  is_published: checkbox(),
}).refine((d) => !d.is_prestasi || Boolean(d.achievement), { message: "Isi capaian untuk album prestasi, mis. Juara Umum.", path: ["achievement"] });

export type GaleriInput = z.infer<typeof galeriSchema>;
