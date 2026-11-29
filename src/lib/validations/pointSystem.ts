import { z } from "zod";
import { checkbox, optionalText } from "./parse";

const order = z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number({ message: "Harus angka." }).int().min(0));

export const pointSystemSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,20}$/, "Kode: 2-20 huruf kecil, angka, atau garis bawah."),
  name: z.string().trim().min(1, "Nama wajib diisi.").max(30, "Nama maksimal 30 karakter."),
  description: optionalText(200),
  is_active: checkbox(),
  sort_order: order,
});
export type PointSystemInput = z.infer<typeof pointSystemSchema>;
