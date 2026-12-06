import { z } from "zod";
import { optionalText, optionalUrl } from "./parse";
import type { SubmissionFile } from "./submission";

export const KAS_TIPE = { pemasukan: "Pemasukan", pengeluaran: "Pengeluaran" } as const;
export type KasTipe = keyof typeof KAS_TIPE;

/** Jumlah rupiah: terima "1.250.000", "Rp 1.250.000", atau "1250000". */
const rupiah = z.preprocess(
  (v) => (typeof v === "string" ? Number(v.replace(/[^\d]/g, "") || "NaN") : v),
  z.number({ message: "Isi jumlah dalam rupiah." }).int().min(1, "Jumlah minimal Rp1.").max(99_999_999_999, "Jumlah terlalu besar."),
);

export const kasSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid."),
  tipe: z.enum(["pemasukan", "pengeluaran"], { message: "Pilih tipe transaksi." }),
  kategori: z.string().trim().min(2, "Kategori minimal 2 karakter.").max(80),
  keterangan: z.string().trim().min(2, "Keterangan minimal 2 karakter.").max(300),
  jumlah: rupiah,
  pic: optionalText(80),
  nota_text: optionalText(200),
  nota_url: optionalUrl(),
  folder: z.string().uuid(),
  files: z.string().optional(),
});
export type KasInput = z.infer<typeof kasSchema>;
export type KasRow = Omit<KasInput, "files"> & { id: string; created_by: string | null; created_at: string; updated_at: string; updated_by: string | null; kas_files?: SubmissionFile[] };

export const formatRupiah = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
