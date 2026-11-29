import { z } from "zod";
import { REGIONS } from "@/lib/regions";
import { checkbox, optionalUrl } from "./parse";

export const klubSchema = z.object({
  name: z.string().trim().min(3, "Nama klub minimal 3 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  registered: checkbox(),
  logo: optionalUrl(),
  banner: optionalUrl(),
});
export type KlubInput = z.infer<typeof klubSchema>;
export type KlubRow = KlubInput & { id: string; created_at: string; updated_at: string };

export const ATHLETE_CLASSES = [
  "M10", "M12", "M14", "M16", "M18", "M20", "M21", "M35", "M40", "M45", "M50", "M55", "M60",
  "W10", "W12", "W14", "W16", "W18", "W20", "W21", "W35", "W40", "W45", "W50", "W55", "W60",
] as const;

export const athleteSchema = z.object({
  name: z.string().trim().min(2, "Nama atlet minimal 2 karakter.").max(120),
  gender: z.enum(["L", "P"], { message: "Pilih jenis kelamin." }),
  class: z.string().trim().min(2, "Kelas wajib diisi.").max(10).toUpperCase(),
  photo: optionalUrl(),
});
export type AthleteInput = z.infer<typeof athleteSchema>;
export type AthleteRow = AthleteInput & {
  id: string;
  klub_id: string;
  created_at: string;
  updated_at: string;
  /** relasi athlete_points(system_id, points) bila di-select */
  athlete_points?: { system_id: string; points: number }[];
};
