import { z } from "zod";
import { REGIONS } from "@/lib/regions";
import { optionalUrl } from "./parse";

export const SDM_ROLES = [
  { value: "mapper", label: "Mapper (pemeta)" },
  { value: "planner", label: "Course Planner" },
  { value: "adviser", label: "Event Adviser" },
] as const;

export const sdmSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  region: z.enum(REGIONS, { message: "Pilih wilayah." }),
  role: z.enum(["mapper", "planner", "adviser"], { message: "Pilih peran." }),
  phone: z.string().trim().min(6, "Nomor telepon wajib diisi.").max(30),
  /** Klub di sistem (opsional). Bila diisi, nama klub disinkronkan otomatis. */
  klub_id: z.preprocess((v) => (v == null || v === "" || v === "__other" ? null : v), z.string().regex(/^[0-9a-f-]{36}$/i, "Klub tidak valid.").nullable()),
  /** Nama klub: otomatis dari klub tertaut, atau teks bebas untuk klub di luar sistem. */
  club: z.string().trim().max(120).optional().default(""),
  photo: optionalUrl(),
}).superRefine((d, ctx) => {
  if (!d.klub_id && d.club.length < 2) ctx.addIssue({ code: "custom", path: ["club"], message: "Pilih klub dari daftar atau tulis nama klub." });
});
export type SdmInput = z.infer<typeof sdmSchema>;
export type SdmRow = SdmInput & { klub_id?: string | null; id: string; member_no?: string | null; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null };
