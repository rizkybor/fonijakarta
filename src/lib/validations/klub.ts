import { z } from "zod";
import { REGIONS } from "@/lib/regions";
import { checkbox, optionalText, optionalUrl } from "./parse";

export const klubSchema = z.object({
  name: z.string().trim().min(3, "Nama klub minimal 3 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  registered: checkbox(),
  logo: optionalUrl(),
  banner: optionalUrl(),
});
export type KlubInput = z.infer<typeof klubSchema>;
export type KlubRow = KlubInput & { id: string; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null };

export const ATHLETE_CLASSES = [
  "M10", "M12", "M14", "M16", "M18", "M20", "M21", "M35", "M40", "M45", "M50", "M55", "M60",
  "W10", "W12", "W14", "W16", "W18", "W20", "W21", "W35", "W40", "W45", "W50", "W55", "W60",
] as const;

export const ATHLETE_STATUS = { active: "Aktif", inactive: "Nonaktif" } as const;
export type AthleteStatus = keyof typeof ATHLETE_STATUS;

const optionalDate = () => z.preprocess((v) => (v == null || v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD.").nullable());

/** Kolom tabel athletes (dibaca publik). */
export const athleteSchema = z.object({
  name: z.string().trim().min(2, "Nama atlet minimal 2 karakter.").max(120),
  gender: z.enum(["L", "P"], { message: "Pilih jenis kelamin." }),
  class: z.string().trim().min(2, "Kelas wajib diisi.").max(10).toUpperCase(),
  photo: optionalUrl(),
  status: z.enum(["active", "inactive"]).default("active"),
});
/** Data diri (tabel athlete_profiles; hanya untuk pengurus berwenang). */
export const athleteProfileSchema = z.object({
  birth_date: optionalDate(),
  birth_place: optionalText(80),
  phone: optionalText(30),
  email: z.preprocess((v) => (v == null || v === "" ? null : v), z.string().trim().email("Email tidak valid.").max(120).nullable()),
  address: optionalText(300),
  joined_at: optionalDate(),
  si_card: optionalText(20),
  notes: optionalText(500),
});
export const athleteFormSchema = athleteSchema.extend(athleteProfileSchema.shape);
export type AthleteInput = z.infer<typeof athleteFormSchema>;
export type AthleteProfileInput = z.infer<typeof athleteProfileSchema>;
export const PROFILE_KEYS = Object.keys(athleteProfileSchema.shape) as (keyof AthleteProfileInput)[];
export const splitAthleteInput = (d: AthleteInput) => {
  const profile = {} as AthleteProfileInput; const base = { ...d } as Record<string, unknown>;
  for (const k of PROFILE_KEYS) { (profile as Record<string, unknown>)[k] = d[k] ?? null; delete base[k]; }
  return { base: base as z.infer<typeof athleteSchema>, profile };
};
export type AthleteRow = z.infer<typeof athleteSchema> & {
  id: string;
  klub_id: string;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
  /** relasi athlete_points(system_id, points) bila di-select */
  athlete_points?: { system_id: string; points: number }[];
  /** relasi athlete_profiles bila di-select (object atau array tergantung PostgREST) */
  athlete_profiles?: AthleteProfileInput | AthleteProfileInput[] | null;
};
export const profileOf = (a: AthleteRow | undefined | null): Partial<AthleteProfileInput> => {
  const p = a?.athlete_profiles; return (Array.isArray(p) ? p[0] : p) ?? {};
};
/** Select atlet + poin + profil. */
export const ATHLETE_FULL = "*, athlete_points(system_id, points), athlete_profiles(*)";
