import { z } from "zod";
import { optionalUrl } from "./parse";
import { klubProfileShape, periodOk } from "./klub";

export const CR_TYPES = {
  klub_update: "Ubah profil klub",
  athlete_create: "Tambah atlet",
  athlete_update: "Ubah atlet",
  athlete_delete: "Hapus atlet",
} as const;
export type CrType = keyof typeof CR_TYPES;

export const CR_STATUS = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
} as const;

export type ChangeRequestRow = {
  id: string;
  klub_id: string;
  requested_by: string;
  type: CrType;
  target_id: string | null;
  payload: Record<string, string | number | null | Record<string, number>>;
  note: string | null;
  status: keyof typeof CR_STATUS;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  klub?: { name: string; region: string } | null;
};

export const klubNameSchema = z.object({
  name: z.string().trim().min(3, "Nama klub minimal 3 karakter.").max(120),
  logo: optionalUrl(),
  banner: optionalUrl(),
  note: z.string().trim().max(300).optional(),
  ...klubProfileShape,
}).refine(periodOk, { message: "Tahun akhir periode harus sama atau setelah tahun awal.", path: ["officer_period_end"] });
