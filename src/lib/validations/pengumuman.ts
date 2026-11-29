import { z } from "zod";
import { checkbox, optionalText, optionalUrl } from "./parse";
import { ROLES, type Role } from "@/lib/auth/roles";

export const ANNOUNCEMENT_KINDS = { info: "Informasi", success: "Kabar baik", warning: "Perhatian", danger: "Penting / mendesak" } as const;

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(120),
  body: optionalText(600),
  kind: z.enum(["info", "success", "warning", "danger"]),
  link_href: optionalUrl(),
  link_label: optionalText(40),
  image: optionalUrl(),
  audience: z.preprocess((v) => (Array.isArray(v) ? v : v ? [v] : []), z.array(z.enum(ROLES)).min(1, "Pilih minimal satu penerima.")),
  is_active: checkbox(),
  starts_at: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().nullable()),
  ends_at: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().nullable()),
  sort_order: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0)),
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type AnnouncementRow = Omit<AnnouncementInput, "audience"> & { id: string; audience: Role[]; created_by: string | null; created_at: string; updated_at: string };
