import { z } from "zod";
import { optionalText, optionalUrl } from "./parse";

export const EVENT_STATUSES = [
  { value: "registration_open", label: "Pendaftaran dibuka" },
  { value: "upcoming", label: "Akan datang" },
  { value: "ongoing", label: "Sedang berlangsung" },
  { value: "completed", label: "Selesai" },
] as const;

export const EVENT_CATEGORIES = ["Event", "Workshop"] as const;

export const EVENT_TYPES = [
  "Sprint Distance", "Middle Distance", "Long Distance", "Relay", "Multi Event",
  "Workshop & Pelatihan", "Training & Sertifikasi", "Klinik Teknis",
] as const;

const isoDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.");

export const eventSchema = z
  .object({
    title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(200),
    starts_at: isoDate,
    ends_at: z.preprocess((v) => (v === "" ? null : v), isoDate.nullable()),
    location: z.string().trim().min(2, "Lokasi wajib diisi.").max(200),
    type: z.string().trim().min(2, "Tipe wajib diisi.").max(80),
    category: z.enum(EVENT_CATEGORIES, { message: "Pilih kategori." }),
    status: z.enum(["registration_open", "upcoming", "ongoing", "completed"], { message: "Pilih status." }),
    image: optionalUrl(),
    registration_link: optionalUrl(),
    organizer: optionalText(120),
  })
  .refine((d) => !d.ends_at || d.ends_at >= d.starts_at, {
    path: ["ends_at"],
    message: "Tanggal selesai harus setelah tanggal mulai.",
  });

export type EventInput = z.infer<typeof eventSchema>;

export type EventRow = {
  id: string;
  title: string;
  date: string;
  starts_at: string | null;
  ends_at: string | null;
  location: string;
  type: string;
  category: string;
  status: string;
  image: string | null;
  registration_link: string | null;
  organizer: string | null;
  is_past: boolean;
  created_at: string;
  updated_at: string;
};
