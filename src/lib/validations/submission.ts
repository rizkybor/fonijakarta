import { z } from "zod";

export const SUBMISSION_TYPES = {
  event_proposal: { label: "Pengajuan event / kegiatan", hint: "Lomba, latihan bersama, workshop, sosialisasi." },
  map_proposal: { label: "Pengajuan peta baru / pembaruan", hint: "Pemetaan area baru atau pembaruan peta lama." },
  certification: { label: "Pengajuan sertifikasi SDM", hint: "Mapper, course planner, atau event adviser." },
  general: { label: "Pengajuan umum / surat", hint: "Permohonan lain yang perlu persetujuan." },
  club_account: { label: "Permohonan akun Pengurus Klub", hint: "Hanya Pengurus Cabang. Disetujui Pengurus Provinsi; akun dibuat otomatis saat disetujui." },
} as const;
/** Jenis yang hanya boleh diajukan Pengurus Cabang ke Provinsi. */
export const CABANG_ONLY_TYPES: SubmissionType[] = ["club_account"];
export type SubmissionType = keyof typeof SUBMISSION_TYPES;

export const SUBMISSION_STATUS = {
  pending: { label: "Menunggu", tone: "warning" },
  revision: { label: "Perlu perbaikan", tone: "danger" },
  approved: { label: "Disetujui", tone: "success" },
  rejected: { label: "Ditolak", tone: "neutral" },
} as const;
export type SubmissionStatus = keyof typeof SUBMISSION_STATUS;

export const PRIORITIES = { normal: "Normal", urgent: "Mendesak" } as const;

/** Field khusus per jenis; disimpan di kolom data (jsonb). */
export type ExtraField = {
  name: string; label: string; type: "text" | "number" | "date" | "select" | "textarea" | "email" | "klub"; required?: boolean; hint?: string; options?: string[];
};
export const EXTRA_FIELDS: Record<SubmissionType, ExtraField[]> = {
  event_proposal: [
    { name: "event_kind", label: "Jenis kegiatan", type: "select", required: true, options: ["Lomba", "Latihan bersama", "Workshop / pelatihan", "Sosialisasi", "Lainnya"] },
    { name: "starts_on", label: "Tanggal mulai", type: "date", required: true },
    { name: "ends_on", label: "Tanggal selesai", type: "date", hint: "Kosongkan jika satu hari." },
    { name: "location", label: "Lokasi", type: "text", required: true },
    { name: "participants", label: "Perkiraan peserta", type: "number", required: true },
    { name: "budget", label: "Perkiraan anggaran (Rp)", type: "number", hint: "Opsional." },
    { name: "pic_name", label: "Penanggung jawab", type: "text", required: true },
    { name: "pic_phone", label: "Telepon penanggung jawab", type: "text", required: true },
  ],
  map_proposal: [
    { name: "area_name", label: "Nama area", type: "text", required: true },
    { name: "map_kind", label: "Jenis", type: "select", required: true, options: ["Peta baru", "Pembaruan peta"] },
    { name: "scale", label: "Skala yang diusulkan", type: "text", hint: "Contoh: 1:4.000" },
    { name: "area_size", label: "Perkiraan luas", type: "text", hint: "Contoh: 0,3 km²" },
    { name: "mapper_name", label: "Pemeta", type: "text", required: true },
    { name: "target_date", label: "Target selesai", type: "date" },
  ],
  certification: [
    { name: "person_name", label: "Nama yang diajukan", type: "text", required: true },
    { name: "cert_role", label: "Peran sertifikasi", type: "select", required: true, options: ["Mapper", "Course planner", "Event adviser"] },
    { name: "club", label: "Klub", type: "text", required: true },
    { name: "phone", label: "Telepon", type: "text", required: true },
    { name: "experience", label: "Pengalaman singkat", type: "textarea", required: true },
  ],
  general: [
    { name: "category", label: "Kategori", type: "select", options: ["Surat rekomendasi", "Izin penggunaan peta", "Kerja sama", "Lainnya"] },
  ],
  club_account: [
    { name: "klub_id", label: "Klub", type: "klub", required: true, hint: "Hanya klub di wilayah Anda yang belum punya akun." },
    { name: "email", label: "Email untuk akun klub", type: "email", required: true, hint: "Email pengurus klub yang akan dipakai login." },
    { name: "contact_name", label: "Nama pengurus klub", type: "text", required: true },
    { name: "contact_phone", label: "Telepon / WhatsApp pengurus", type: "text", required: true },
  ],
};

/** Konteks untuk templat judul/uraian otomatis. */
export type TemplateContext = { submitter: string; region: string; klubName?: string };
/**
 * Autotext judul & uraian per jenis. Bagian dalam kurung siku diisi/diganti pengaju.
 * Teks tetap bisa diedit; form hanya mengganti bila isian masih sama dengan templat sebelumnya.
 */
export const SUBMISSION_TEMPLATES: Record<SubmissionType, { title: (c: TemplateContext) => string; description: (c: TemplateContext) => string }> = {
  event_proposal: {
    title: () => "Pengajuan Kegiatan: [nama kegiatan]",
    description: (c) => `Dengan hormat,\n\n${c.submitter} mengajukan permohonan persetujuan penyelenggaraan kegiatan [nama kegiatan] yang direncanakan pada [tanggal] di [lokasi], dengan tujuan [tujuan kegiatan] dan perkiraan peserta [jumlah] orang.\n\nKami mohon dukungan dan persetujuan Pengurus agar kegiatan ini dapat terlaksana. Rincian lengkap terlampir.\n\nAtas perhatian dan persetujuannya kami ucapkan terima kasih.`,
  },
  map_proposal: {
    title: () => "Pengajuan Peta: [nama area]",
    description: (c) => `Dengan hormat,\n\n${c.submitter} mengajukan [pembuatan peta baru / pembaruan peta] untuk area [nama area] di wilayah ${c.region}, dengan skala [skala] dan perkiraan luas [luas]. Pemetaan akan dilakukan oleh [nama pemeta] dengan target selesai [bulan/tahun].\n\nPeta ini dibutuhkan untuk [latihan rutin / lomba / pembinaan]. Mohon persetujuan dan arahan lebih lanjut.\n\nTerima kasih.`,
  },
  certification: {
    title: () => "Pengajuan Sertifikasi SDM: [nama]",
    description: (c) => `Dengan hormat,\n\n${c.submitter} mengajukan [nama] untuk mengikuti sertifikasi sebagai [Mapper / Course Planner / Event Adviser]. Yang bersangkutan aktif di klub [nama klub] dan memiliki pengalaman [ringkasan pengalaman].\n\nMohon pertimbangan dan persetujuan agar yang bersangkutan dapat tercatat sebagai SDM tersertifikasi FONI DKI Jakarta.\n\nTerima kasih.`,
  },
  general: {
    title: () => "Permohonan: [perihal]",
    description: (c) => `Dengan hormat,\n\n${c.submitter} mengajukan permohonan [perihal] dengan latar belakang [uraian singkat].\n\nHal yang dimohonkan: [rincian permohonan].\n\nAtas perhatian dan persetujuannya kami ucapkan terima kasih.`,
  },
  club_account: {
    title: (c) => `Permohonan Akun Pengurus Klub ${c.klubName ?? "[nama klub]"}`,
    description: (c) => `Dengan hormat,\n\n${c.submitter} mengajukan pembuatan akun Pengurus Klub untuk ${c.klubName ?? "[nama klub]"} (wilayah ${c.region}) agar klub dapat mengelola data atlet, mengajukan perubahan, dan mengirim laporan secara mandiri melalui SISDAT FONI DKI Jakarta.\n\nData pengurus klub yang ditunjuk sebagai pemegang akun tercantum pada bagian detail. Mohon persetujuan Pengurus Provinsi; akun akan dibuat otomatis setelah disetujui.\n\nTerima kasih.`,
  },
};

export const FILE_MAX_BYTES = 1.5 * 1024 * 1024; // 1,5 MB per file
export const FILE_MAX_COUNT = 8;
export const FILE_ACCEPT: Record<string, string> = {
  "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

const baseSchema = z.object({
  type: z.enum(Object.keys(SUBMISSION_TYPES) as [SubmissionType, ...SubmissionType[]], { message: "Pilih jenis pengajuan." }),
  title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(150),
  description: z.string().trim().min(20, "Uraian minimal 20 karakter.").max(3000),
  priority: z.enum(["normal", "urgent"]),
  due_date: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable()),
  folder: z.string().uuid("Folder lampiran tidak valid."),
  files: z.string().optional(), // JSON [{path,name,size,mime}]
});
export const submissionSchema = baseSchema;
export type SubmissionInput = z.infer<typeof submissionSchema>;

/** Validasi field khusus sesuai jenis; kembalikan data jsonb atau error per field. */
export function parseExtra(type: SubmissionType, formData: FormData): { data: Record<string, string | number>; errors: Record<string, string> } {
  const data: Record<string, string | number> = {};
  const errors: Record<string, string> = {};
  for (const f of EXTRA_FIELDS[type]) {
    const raw = String(formData.get(`extra.${f.name}`) ?? "").trim();
    if (!raw) { if (f.required) errors[`extra.${f.name}`] = `${f.label} wajib diisi.`; continue; }
    if (f.type === "number") { const n = Number(raw); if (!Number.isFinite(n) || n < 0) { errors[`extra.${f.name}`] = `${f.label} harus angka.`; continue; } data[f.name] = n; continue; }
    if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) { errors[`extra.${f.name}`] = `${f.label} tidak valid.`; continue; }
    if (f.type === "select" && f.options && !f.options.includes(raw)) { errors[`extra.${f.name}`] = `${f.label} tidak valid.`; continue; }
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) { errors[`extra.${f.name}`] = `${f.label} tidak valid.`; continue; }
    if (f.type === "klub" && !/^[0-9a-f-]{36}$/i.test(raw)) { errors[`extra.${f.name}`] = `Pilih ${f.label.toLowerCase()}.`; continue; }
    data[f.name] = raw.slice(0, 2000);
  }
  return { data, errors };
}

export type SubmissionRow = {
  id: string; type: SubmissionType; title: string; description: string; data: Record<string, string | number>;
  priority: "normal" | "urgent"; due_date: string | null; folder: string; status: SubmissionStatus;
  submitted_by: string; submitter_role: "klub" | "cabang"; klub_id: string | null; region: string; target_level: "cabang" | "provinsi";
  reviewed_by: string | null; reviewed_at: string | null; review_note: string | null; submitted_at: string; created_at: string; updated_at: string;
  klub?: { name: string } | null;
  submission_files?: SubmissionFile[];
  /** Diisi halaman detail untuk club_account: nama klub yang dimohonkan. */
  target_klub?: { id: string; name: string; region: string } | null;
};
export type SubmissionFile = { id: string; path: string; name: string; size: number; mime: string };
