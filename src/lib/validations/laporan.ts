import { z } from "zod";
import type { SubmissionFile } from "./submission";

export const REPORT_TYPES = {
  monthly: { label: "Laporan bulanan", hint: "Rangkuman kegiatan rutin satu bulan." },
  activity: { label: "Laporan kegiatan / event", hint: "Satu kegiatan tertentu: lomba, latihan, workshop." },
  annual: { label: "Laporan tahunan", hint: "Rekap satu tahun untuk rapat atau musyawarah." },
  special: { label: "Laporan khusus", hint: "Hal tertentu yang diminta pengurus di atasnya." },
} as const;
export type ReportType = keyof typeof REPORT_TYPES;

export const REPORT_STATUS = {
  draft: { label: "Draf", tone: "neutral" },
  submitted: { label: "Terkirim", tone: "warning" },
  revision: { label: "Perlu perbaikan", tone: "danger" },
  reviewed: { label: "Diterima", tone: "success" },
} as const;
export type ReportStatus = keyof typeof REPORT_STATUS;

/** Bagian naratif yang direkomendasikan (tersimpan di kolom sections). */
export const REPORT_SECTIONS: { key: string; label: string; hint: string; required?: boolean }[] = [
  { key: "activities", label: "Kegiatan yang dilaksanakan", hint: "Daftar kegiatan, tanggal, tempat, jumlah peserta.", required: true },
  { key: "achievements", label: "Prestasi & hasil", hint: "Medali, peringkat, rekor, atau capaian lain." },
  { key: "membership", label: "Keanggotaan & pembinaan", hint: "Atlet baru, pelatihan, sertifikasi, perubahan pengurus." },
  { key: "finance", label: "Keuangan ringkas", hint: "Sumber dana, pemasukan, pengeluaran utama (opsional, angka di bawah)." },
  { key: "issues", label: "Kendala", hint: "Hambatan yang dihadapi dan bantuan yang dibutuhkan." },
  { key: "plans", label: "Rencana periode berikutnya", hint: "Agenda dan target yang akan datang." },
];

/** Angka ringkas yang direkomendasikan (tersimpan di kolom metrics). */
export const REPORT_METRICS: { key: string; label: string; unit?: string }[] = [
  { key: "activities_count", label: "Jumlah kegiatan" },
  { key: "participants", label: "Total peserta" },
  { key: "athletes_active", label: "Atlet aktif" },
  { key: "new_members", label: "Anggota / atlet baru" },
  { key: "income", label: "Pemasukan", unit: "Rp" },
  { key: "expense", label: "Pengeluaran", unit: "Rp" },
];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.");
export const reportSchema = z
  .object({
    type: z.enum(Object.keys(REPORT_TYPES) as [ReportType, ...ReportType[]], { message: "Pilih jenis laporan." }),
    title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(150),
    period_start: isoDate,
    period_end: isoDate,
    summary: z.string().trim().min(20, "Ringkasan minimal 20 karakter.").max(2000),
    folder: z.string().uuid(),
    files: z.string().optional(),
    intent: z.enum(["draft", "submit"]).default("draft"),
  })
  .refine((d) => d.period_end >= d.period_start, { path: ["period_end"], message: "Akhir periode harus setelah awal periode." });
export type ReportInput = z.infer<typeof reportSchema>;

export function parseSections(formData: FormData): { sections: Record<string, string>; errors: Record<string, string> } {
  const sections: Record<string, string> = {}, errors: Record<string, string> = {};
  for (const s of REPORT_SECTIONS) {
    const v = String(formData.get(`section.${s.key}`) ?? "").trim().slice(0, 4000);
    if (s.required && !v) errors[`section.${s.key}`] = `${s.label} wajib diisi.`;
    if (v) sections[s.key] = v;
  }
  return { sections, errors };
}
export function parseMetrics(formData: FormData): { metrics: Record<string, number>; errors: Record<string, string> } {
  const metrics: Record<string, number> = {}, errors: Record<string, string> = {};
  for (const m of REPORT_METRICS) {
    const raw = String(formData.get(`metric.${m.key}`) ?? "").replace(/[.\s]/g, "").trim();
    if (!raw) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) { errors[`metric.${m.key}`] = `${m.label} harus angka.`; continue; }
    metrics[m.key] = n;
  }
  return { metrics, errors };
}

export type ReportRow = {
  id: string; type: ReportType; title: string; period_start: string; period_end: string; summary: string;
  sections: Record<string, string>; metrics: Record<string, number>; folder: string; status: ReportStatus;
  submitted_by: string; submitter_role: "klub" | "cabang" | "provinsi"; klub_id: string | null; region: string | null; target_level: "cabang" | "provinsi" | "pusat";
  submitted_at: string | null; reviewed_by: string | null; reviewed_at: string | null; review_note: string | null; created_at: string; updated_at: string;
  klub?: { name: string } | null; report_files?: SubmissionFile[];
};
export const TARGET_LABEL: Record<ReportRow["target_level"], string> = { cabang: "Pengurus Cabang", provinsi: "Pengurus Provinsi DKI Jakarta", pusat: "Pengurus Pusat FONI" };
