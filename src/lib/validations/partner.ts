import { z } from "zod";
import { checkbox, optionalText } from "./parse";

export const PARTNER_KINDS = [
  { value: "partner", label: "Pendukung (logo di beranda)" },
  { value: "sponsor", label: "Sponsor (sidebar berita)" },
] as const;

export const SPONSOR_TIERS = ["platinum", "gold", "silver"] as const;

const order = z.preprocess(
  (v) => (v === "" || v == null ? 0 : Number(v)),
  z.number({ message: "Harus angka." }).int("Harus bilangan bulat.").min(0),
);

/** Logo boleh URL penuh (Storage) atau path statis "/logo/..." */
const logo = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().refine((s) => /^https?:\/\//.test(s) || s.startsWith("/"), "Logo harus URL atau path yang diawali /.").nullable(),
);

export const partnerSchema = z
  .object({
    kind: z.enum(["partner", "sponsor"], { message: "Pilih jenis." }),
    name: z.string().trim().min(2, "Nama wajib diisi.").max(120),
    logo,
    link: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().url("URL tidak valid.").nullable(),
    ),
    tier: optionalText(20),
    is_active: checkbox(),
    sort_order: order,
  })
  .refine((d) => d.kind !== "partner" || Boolean(d.logo), { path: ["logo"], message: "Logo wajib untuk pendukung." });

export type PartnerInput = z.infer<typeof partnerSchema>;
export type PartnerRow = PartnerInput & { id: string; created_at: string; updated_at: string };
