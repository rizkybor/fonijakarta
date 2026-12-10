import { z } from "zod";
import { checkClass } from "@/lib/athleteClass";
import { REGIONS } from "@/lib/regions";
import { checkbox, optionalText, optionalUrl } from "./parse";
import { IOF_ID_RE } from "@/lib/iof";

const blank = (v: unknown) => v == null || (typeof v === "string" && v.trim() === "");
const optDate = () => z.preprocess((v) => (blank(v) ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid.").nullable());
const optYear = () => z.preprocess((v) => (blank(v) ? null : Number(v)), z.number().int("Tahun harus angka.").min(1950, "Tahun tidak valid.").max(2100, "Tahun tidak valid.").nullable());
const optPhone = () => z.preprocess((v) => (blank(v) ? null : String(v).trim()), z.string().regex(/^\+?[0-9][0-9 \-]{6,18}$/, "Nomor tidak valid (contoh 0812xxxxxxx).").nullable());
const optEmail = () => z.preprocess((v) => (blank(v) ? null : String(v).trim()), z.string().email("Email tidak valid.").max(120).nullable());
const optHandle = () => z.preprocess((v) => (blank(v) ? null : String(v).trim()), z.string().max(200, "Terlalu panjang.").nullable());

/** Field profil & pengurus klub (semua opsional). Nomor WhatsApp pengurus disimpan terpisah (klub_private). */
export const klubProfileShape = {
  founded_at: optDate(),
  address: optionalText(300),
  phone: optPhone(),
  email: optEmail(),
  instagram: optHandle(),
  tiktok: optHandle(),
  facebook: optHandle(),
  youtube: optHandle(),
  website: optionalUrl(),
  officer_period_start: optYear(),
  officer_period_end: optYear(),
  chair_name: optionalText(120),
  secretary_name: optionalText(120),
  treasurer_name: optionalText(120),
  chair_phone: optPhone(),
  secretary_phone: optPhone(),
  treasurer_phone: optPhone(),
};
export const PRIVATE_KEYS = ["chair_phone", "secretary_phone", "treasurer_phone"] as const;
const periodOk = (d: { officer_period_start?: number | null; officer_period_end?: number | null }) => !d.officer_period_start || !d.officer_period_end || d.officer_period_end >= d.officer_period_start;

export const klubSchema = z.object({
  name: z.string().trim().min(3, "Nama klub minimal 3 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  registered: checkbox(),
  logo: optionalUrl(),
  banner: optionalUrl(),
  ...klubProfileShape,
}).refine(periodOk, { message: "Tahun akhir periode harus sama atau setelah tahun awal.", path: ["officer_period_end"] });
export type KlubInput = z.infer<typeof klubSchema>;
export type KlubPrivate = { chair_phone: string | null; secretary_phone: string | null; treasurer_phone: string | null };
export type KlubRow = Omit<KlubInput, (typeof PRIVATE_KEYS)[number]> & { id: string; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null };

/** Pisahkan input form menjadi kolom tabel klub (publik) dan klub_private (nomor WhatsApp pengurus). */
export function splitKlubInput<T extends Partial<Record<(typeof PRIVATE_KEYS)[number], string | null>>>(d: T) {
  const base = { ...d } as Record<string, unknown>; const priv: Record<string, string | null> = {};
  for (const k of PRIVATE_KEYS) { priv[k] = (d[k] as string | null | undefined) ?? null; delete base[k]; }
  return { base: base as Omit<T, (typeof PRIVATE_KEYS)[number]>, priv: priv as KlubPrivate };
}
export { periodOk };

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
  /** IOF ID (opsional, publik, unik). */
  iof_id: z.preprocess((v) => (blank(v) ? null : String(v).trim()), z.string().regex(IOF_ID_RE, "IOF ID hanya angka, contoh 33336.").nullable()),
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
export const athleteFormSchema = athleteSchema.extend(athleteProfileSchema.shape).superRefine((d, ctx) => {
  const chk = checkClass(d.class, d.birth_date);
  if (chk?.status === "invalid") ctx.addIssue({ code: "custom", path: ["class"], message: chk.message });
});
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
  /** Nomor anggota FiDi (dibuat otomatis oleh database). */
  member_no?: string | null;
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
