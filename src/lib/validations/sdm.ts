import { z } from "zod";
import { REGIONS } from "@/lib/regions";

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
});
export type SdmInput = z.infer<typeof sdmSchema>;
export type SdmRow = SdmInput & { id: string; created_at: string; updated_at: string };
