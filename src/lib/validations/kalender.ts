import { z } from "zod";
import { checkbox, optionalText, optionalUrl } from "./parse";
import { KALENDER_KIND_VALUES } from "@/lib/kalender";

const optDate = () => z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable());
const optTime = () => z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Jam tidak valid.").nullable());

export const kalenderSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(140),
  kind: z.enum(KALENDER_KIND_VALUES, { message: "Pilih jenis agenda." }),
  starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai wajib diisi."),
  ends_on: optDate(),
  start_time: optTime(),
  end_time: optTime(),
  location: optionalText(140),
  link: optionalUrl(),
  notes: optionalText(500),
  is_published: checkbox(),
  event_id: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid("Event tidak valid.").nullable()),
})
  .refine((d) => !d.ends_on || d.ends_on >= d.starts_on, { message: "Tanggal selesai harus sama atau setelah tanggal mulai.", path: ["ends_on"] })
  .refine((d) => !d.end_time || Boolean(d.start_time), { message: "Isi jam mulai terlebih dahulu.", path: ["end_time"] })
  .refine((d) => !d.start_time || !d.end_time || d.end_time > d.start_time, { message: "Jam selesai harus setelah jam mulai.", path: ["end_time"] });
export type KalenderInput = z.infer<typeof kalenderSchema>;
