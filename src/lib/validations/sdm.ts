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
  club: z.string().trim().min(2, "Klub wajib diisi.").max(120),
  photo: optionalUrl(),
});
export type SdmInput = z.infer<typeof sdmSchema>;
export type SdmRow = SdmInput & { id: string; member_no?: string | null; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null };
