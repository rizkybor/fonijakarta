import { z } from "zod";
import { optionalText, optionalUrl } from "./parse";
import type { SubmissionFile } from "./submission";

/** Kategori = tab spreadsheet "Surat-surat". */
export const SURAT_KATEGORI = {
  internal: { label: "Surat internal", tab: "S. INTERNAL", sifat: "A", hint: "Untuk pengurus atau anggota internal FONI DKI Jakarta." },
  eksternal: { label: "Surat eksternal", tab: "S. EKSTERNAL", sifat: "B", hint: "Untuk KONI/KORMI, Dispora, FONI Pusat, klub, sponsor, dan pihak luar." },
  lainnya: { label: "Surat lainnya", tab: "S. LAINNYA", sifat: "C", hint: "Mis. ketetapan musyawarah (sifat MUSPROV-I)." },
} as const;
export type SuratKategori = keyof typeof SURAT_KATEGORI;
export const KATEGORI_KEYS = Object.keys(SURAT_KATEGORI) as SuratKategori[];

/** Kode jenis surat (tab Panduan). */
export const JENIS_SURAT: Record<string, string> = {
  SB: "Surat Biasa", SU: "Surat Umum", UN: "Undangan", SK: "Surat Keputusan", SM: "Surat Mandat", SP: "Surat Pengantar",
  RK: "Rekomendasi", SKT: "Keterangan", MO: "Kerjasama", PN: "Pengesahan", PR: "Proposal", IN: "Invoice/Tagihan", PH: "Penghargaan",
};

export const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "026/B/SB/FONI-DKI/XI/2026"; bagian kosong atau "-" dilewati. */
export function nomorSurat(s: { nomor: string; sifat?: string | null; jenis?: string | null; org?: string | null; bulan?: string | null; tahun?: number | string | null }) {
  return [s.nomor, s.sifat, s.jenis, s.org, s.bulan, s.tahun].map((x) => (x == null ? "" : String(x).trim())).filter((x) => x && x !== "-").join("/");
}
export const formatTanggalId = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${BULAN_ID[m - 1]} ${y}`; };
export const padNomor = (n: number) => String(n).padStart(3, "0");

export const suratSchema = z.object({
  kategori: z.enum(["internal", "eksternal", "lainnya"], { message: "Pilih kategori surat." }),
  nomor: z.string().trim().min(1, "Isi nomor urut.").max(12),
  sifat: z.string().trim().max(30).default(""),
  jenis: z.string().trim().max(20).default(""),
  org: z.string().trim().max(30).default("FONI-DKI"),
  bulan: z.string().trim().max(6).default(""),
  tahun: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(2000).max(2100).nullable()),
  tanggal: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable()),
  perihal: z.string().trim().min(3, "Perihal minimal 3 karakter.").max(600),
  ditujukan: optionalText(300),
  instansi: optionalText(300),
  pic_kontak: optionalText(80),
  an_fu: optionalText(120),
  lampiran: optionalText(80),
  keterangan: optionalText(300),
  link_text: optionalText(200),
  link_url: optionalUrl(),
  folder: z.string().uuid(),
  files: z.string().optional(),
});
export type SuratInput = z.infer<typeof suratSchema>;
export type SuratRow = Omit<SuratInput, "files"> & { id: string; tanggal_text: string | null; created_by: string | null; updated_by: string | null; created_at: string; updated_at: string; surat_files?: SubmissionFile[] };
