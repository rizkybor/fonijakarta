import { z } from "zod";
import { optionalText } from "./parse";

import { REGIONS } from "@/lib/regions";
export { REGIONS };

/** Kebaruan peta (menggantikan status Aktif/Perlu pembaruan); dihitung dari tahun terakhir peta. */
export const MAP_FRESHNESS = [
  { value: "terbaru", label: "Peta terbaru" },
  { value: "lama", label: "Peta lama" },
] as const;

const mapperEntry = z.object({
  kind: z.enum(["pembuat", "pembaruan"]),
  names: z.array(z.string().trim().min(2, "Nama mapper minimal 2 karakter.").max(80)).min(1, "Isi minimal satu nama mapper.").max(12, "Maksimal 12 nama per entri."),
  date: z.string().trim().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "Tanggal tidak valid.").or(z.literal("")),
  note: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(120).nullable().optional()),
}).refine((m) => m.kind === "pembuat" || m.date.length >= 7, { message: "Pembaruan wajib mencantumkan bulan dan tahun.", path: ["date"] });

/** Riwayat mapper dari input tersembunyi (JSON). */
const mappersField = z.preprocess((v) => {
  if (typeof v !== "string" || !v.trim()) return [];
  try { return JSON.parse(v); } catch { return v; }
}, z.array(mapperEntry, { message: "Riwayat mapper tidak valid." }).max(40, "Maksimal 40 entri riwayat mapper."));

/** Pilihan standar peta di form (selain itu bisa diketik sendiri, mis. versi "ISSprOM 2019-2"). */
export const MAP_NORMS = ["ISSprOM", "ISSOM", "ISOM", "ISInOM"] as const;
/** Pilihan perangkat lunak pemetaan (selain itu bisa diketik sendiri). */
export const MAP_SOFTWARE = ["OCAD", "OOM", "OCCA"] as const;

/** Jenis peta (keluarga standar IOF) dari teks norm, mis. "ISSprOM 2019-2" -> "ISSprOM". */
export const MAP_KINDS = [
  { value: "ISSprOM", label: "ISSprOM (sprint)" },
  { value: "ISSOM", label: "ISSOM (sekolah)" },
  { value: "ISOM", label: "ISOM (foot/forest)" },
  { value: "ISInOM", label: "ISInOM (indoor)" },
  { value: "ISSkiOM", label: "ISSkiOM (ski)" },
  { value: "ISMTBOM", label: "ISMTBOM (MTB)" },
] as const;
export const mapKindOf = (norm: string | null | undefined) => (norm ?? "").trim().split(/\s+/)[0] ?? "";

const req = (msg: string, max = 60) => z.string().trim().min(1, msg).max(max);

export const petaSchema = z.object({
  name: z.string().trim().min(3, "Nama peta minimal 3 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  scale: req("Skala wajib diisi.", 20),
  contour_interval: req("Interval kontur wajib diisi.", 20),
  year: z.string().trim().regex(/^\d{4}$/, "Tahun harus 4 digit."),
  norm: req("Standar peta wajib diisi."),
  area_size: req("Luas area wajib diisi.", 30),
  image: z.string().trim().url("Gambar peta wajib diunggah."),
  software: optionalText(60),
  notes: optionalText(500),
  contact_name: optionalText(80),
  contact_phone: optionalText(30),
  contact_email: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().email("Email tidak valid.").nullable(),
  ),
  contact_instagram: optionalText(80),
  contact_twitter: optionalText(80),
  contact_facebook: optionalText(120),
  mappers: mappersField,
}).superRefine((d, ctx) => {
  for (const [i, m] of d.mappers.entries()) {
    if (m.date && Number(m.date.slice(0, 4)) < Number(d.year) && m.kind === "pembaruan") {
      ctx.addIssue({ code: "custom", path: ["mappers"], message: `Pembaruan #${i + 1} (${m.names.join(", ")}) lebih awal dari tahun pembuatan peta.` });
    }
  }
});

export type PetaInput = z.infer<typeof petaSchema>;

export type PetaRow = PetaInput & { id: string; status?: string; latest_year?: number | null; created_by?: string | null; created_at: string; updated_at: string };
