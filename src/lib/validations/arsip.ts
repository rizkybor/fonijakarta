import { z } from "zod";
import { optionalText } from "./parse";
import type { SubmissionFile } from "./submission";

export const ARCHIVE_CATEGORIES = {
  sk: "Surat Keputusan (SK)",
  surat_masuk: "Surat masuk",
  surat_keluar: "Surat keluar",
  notulen: "Notulen rapat / musyawarah",
  proposal: "Proposal",
  laporan: "Laporan",
  keuangan: "Keuangan",
  legal: "Legalitas & AD/ART",
  kerjasama: "Kerja sama / MoU",
  dokumentasi: "Dokumentasi",
  lainnya: "Lainnya",
} as const;
export type ArchiveCategory = keyof typeof ARCHIVE_CATEGORIES;

export const CONFIDENTIALITY = { internal: "Internal", rahasia: "Rahasia" } as const;

export const archiveSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(200),
  category: z.enum(Object.keys(ARCHIVE_CATEGORIES) as [ArchiveCategory, ...ArchiveCategory[]], { message: "Pilih kategori." }),
  doc_number: optionalText(80),
  doc_date: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable()),
  issuer: optionalText(150),
  recipient: optionalText(150),
  description: optionalText(2000),
  tags: z.preprocess((v) => String(v ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12), z.array(z.string().max(30))),
  confidentiality: z.enum(["internal", "rahasia"]),
  folder: z.string().uuid(),
  files: z.string().optional(),
});
export type ArchiveInput = z.infer<typeof archiveSchema>;
export type ArchiveRow = Omit<ArchiveInput, "files"> & { id: string; created_by: string | null; created_at: string; updated_at: string; archive_files?: SubmissionFile[] };
