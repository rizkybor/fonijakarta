import { z } from "zod";
import { checkbox, optionalText, optionalUrl } from "./parse";

export const EVENT_STATUSES = [
  { value: "registration_open", label: "Pendaftaran dibuka" },
  { value: "upcoming", label: "Akan datang" },
  { value: "ongoing", label: "Sedang berlangsung" },
  { value: "completed", label: "Selesai" },
] as const;

export const EVENT_CATEGORIES = ["Event", "Workshop"] as const;

export const EVENT_TYPES = [
  "Sprint Distance", "Middle Distance", "Long Distance", "Relay", "Multi Event",
  "Workshop & Pelatihan", "Training & Sertifikasi", "Klinik Teknis", "Seleksi", "Lainnya",
] as const;

/** Kontak informasi event: label bebas (mis. "WhatsApp Humas (Ferry)") + nilai (nomor/email/tautan). */
export type EventContact = { label: string; value: string };
export const EVENT_CONTACT_MAX = 5;
const contactsSchema = z.preprocess(
  (v) => {
    if (typeof v !== "string" || !v.trim()) return [];
    try { return JSON.parse(v); } catch { return v; }
  },
  z.array(z.object({ label: z.string().trim().max(60, "Label kontak maks 60 karakter."), value: z.string().trim().max(120, "Kontak maks 120 karakter.") }), { message: "Daftar kontak tidak valid." })
    .transform((a) => a.filter((c) => c.value).map((c) => ({ label: c.label || "WhatsApp", value: c.value })))
    .pipe(z.array(z.object({ label: z.string(), value: z.string() })).max(EVENT_CONTACT_MAX, `Maksimal ${EVENT_CONTACT_MAX} kontak.`)),
);

/** Nomor telepon Indonesia → tautan wa.me (0812… / +62 812… / 62812…); selain itu null. */
export function whatsappHref(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  if (!/^(\+?62|0)8\d{7,12}$/.test(digits)) return null;
  return `https://wa.me/${digits.replace(/^\+/, "").replace(/^0/, "62")}`;
}

export const EVENT_DESCRIPTION_MAX = 5000;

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
    description: optionalText(EVENT_DESCRIPTION_MAX),
    contacts: contactsSchema,
    show_in_calendar: checkbox(),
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
  description: string | null;
  contacts: EventContact[] | null;
  show_in_calendar?: boolean | null;
  is_past: boolean;
  created_at: string;
  updated_at: string;
};
