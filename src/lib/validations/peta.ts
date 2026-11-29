import { z } from "zod";
import { optionalText } from "./parse";

import { REGIONS } from "@/lib/regions";
export { REGIONS };

export const MAP_STATUSES = [
  { value: "Active", label: "Aktif" },
  { value: "Update", label: "Perlu pembaruan" },
] as const;

export const MAP_NORMS = ["ISSprOM 2019-2", "ISOM 2017-2", "ISSkiOM 2019", "ISMTBOM 2022"] as const;

const req = (msg: string, max = 60) => z.string().trim().min(1, msg).max(max);

export const petaSchema = z.object({
  name: z.string().trim().min(3, "Nama peta minimal 3 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  scale: req("Skala wajib diisi.", 20),
  contour_interval: req("Interval kontur wajib diisi.", 20),
  year: z.string().trim().regex(/^\d{4}$/, "Tahun harus 4 digit."),
  norm: req("Standar peta wajib diisi."),
  area_size: req("Luas area wajib diisi.", 30),
  status: z.enum(["Active", "Update"], { message: "Pilih status." }),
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
});

export type PetaInput = z.infer<typeof petaSchema>;

export type PetaRow = PetaInput & { id: string; created_by?: string | null; created_at: string; updated_at: string };
