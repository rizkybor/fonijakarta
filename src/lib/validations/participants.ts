import { z } from "zod";
import { optionalText } from "./parse";
import { ORIGIN_TYPES, type OriginType } from "@/lib/participants";
import { optionalAmount } from "./events";

const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const optionalId = () => z.preprocess((v) => (v == null || v === "" ? null : v), z.string().regex(uuidLike, "ID tidak valid.").nullable());

export const participantSchema = z.object({
  klub_id: optionalId(),
  athlete_id: optionalId(),
  origin_type: z.enum(Object.keys(ORIGIN_TYPES) as [OriginType, ...OriginType[]]).default("klub"),
  origin_name: optionalText(150),
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  gender: z.enum(["L", "P"], { message: "Pilih jenis kelamin." }),
  birth_year: z.coerce.number({ message: "Isi tahun lahir." }).int("Tahun lahir tidak valid.").min(1920, "Tahun lahir tidak valid.").max(new Date().getFullYear(), "Tahun lahir tidak valid."),
  phone: z.string().trim().min(8, "Isi nomor WA yang valid.").max(30).regex(/^[\d+\s().-]+$/, "Nomor WA hanya angka."),
  emergency_contact: optionalText(150),
  class: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(10).nullable()),
  bib: optionalText(12),
  status: z.enum(["registered", "checked_in", "no_show", "cancelled"]).default("registered"),
  notes: optionalText(500),
  // Pembayaran (hanya dipakai untuk event berbayar)
  fee_amount: optionalAmount(),
  payment_status: z.enum(["unpaid", "paid", "waived"]).default("unpaid"),
  payment_method: z.preprocess((v) => (v === "" ? null : v), z.enum(["tunai", "transfer", "qris", "lainnya"]).nullable().default(null)),
  paid_amount: optionalAmount(),
  payment_ref: optionalText(150),
});
export type ParticipantInput = z.infer<typeof participantSchema>;
