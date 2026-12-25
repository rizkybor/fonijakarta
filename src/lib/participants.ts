/**
 * Peserta event (migrasi 5500): tipe, label, kelas otomatis, dan pembaca teks tempel (Excel/Sheets/CSV).
 * Aman dipakai di klien maupun server.
 */
import { ATHLETE_CLASSES } from "@/lib/validations/klub";

export const PARTICIPANT_STATUSES = {
  registered: { label: "Terdaftar", tone: "info" },
  checked_in: { label: "Hadir", tone: "success" },
  no_show: { label: "Tidak hadir", tone: "warning" },
  cancelled: { label: "Batal", tone: "neutral" },
} as const;
export type ParticipantStatus = keyof typeof PARTICIPANT_STATUSES;

/** Pendaftaran mandiri (migrasi 5900): klub/publik mendaftar → menunggu konfirmasi panitia. */
export const REG_STATUSES = {
  pending: { label: "Menunggu konfirmasi", tone: "warning" },
  rejected: { label: "Ditolak", tone: "danger" },
} as const;
export type RegStatus = keyof typeof REG_STATUSES;
export const isRegStatus = (s: string): s is RegStatus => s === "pending" || s === "rejected";

export const ORIGIN_TYPES = {
  klub: "Klub FONI",
  sekolah: "Sekolah / Kampus / Sispala",
  instansi: "Instansi",
  komunitas: "Komunitas",
  perorangan: "Perorangan / Umum",
} as const;
export type OriginType = keyof typeof ORIGIN_TYPES;

export const PARTICIPANT_SOURCES = { manual: "Manual", import: "Impor", onsite: "Di tempat", sisdat: "Didaftarkan klub", public: "Formulir publik", fidi: "Jalur FiDi", yaap: "Lewat YAAP" } as const;

/** FiDi = peserta tertaut data atlet yang punya nomor FiDi; selain itu Non FiDi (belum terdaftar / luar DKI). */
export const isFidiParticipant = (p: { athlete_id: string | null; athlete?: { member_no?: string | null } | null }) =>
  Boolean(p.athlete_id && p.athlete?.member_no);

/** Baris peserta lengkap (halaman kelola; hanya untuk pemegang hak peserta.manage). */
export type ParticipantRow = {
  id: string;
  event_id: string;
  athlete_id: string | null;
  klub_id: string | null;
  origin_type: OriginType;
  origin_name: string | null;
  name: string;
  gender: "L" | "P";
  birth_year: number | null;
  phone: string | null;
  emergency_contact: string | null;
  class: string | null;
  bib: string | null;
  status: ParticipantStatus | RegStatus;
  checked_in_at: string | null;
  source: keyof typeof PARTICIPANT_SOURCES;
  email?: string | null;
  payment_proof?: string | null;
  review_note?: string | null;
  notes: string | null;
  ticket_code: string;
  ticket_sent_at?: string | null;
  payment_status?: "unpaid" | "paid" | "waived" | null;
  fee_amount?: number | null;
  paid_amount?: number | null;
  paid_at?: string | null;
  payment_method?: "tunai" | "transfer" | "qris" | "lainnya" | null;
  payment_ref?: string | null;
  ticket_sent_to?: string | null;
  created_at: string;
  klub?: { name: string; region: string; registered: boolean | null } | null;
  athlete?: { member_no: string | null; class?: string | null } | null;
};

/** Baris ringkas layar registrasi ulang (RPC checkin_list): tanpa WA, tahun lahir, kontak darurat. */
export type CheckinRow = {
  id: string; name: string; gender: string; class: string | null; bib: string | null; status: ParticipantStatus;
  checked_in_at: string | null; klub_name: string | null; region: string | null; origin_type: OriginType; origin_name: string | null;
  has_athlete: boolean; has_fidi: boolean; member_no: string | null; ticket_code: string; notes: string | null;
  /** Hanya terisi untuk event berbayar (migrasi 5700). */
  payment_status?: "unpaid" | "paid" | "waived" | null; amount_due?: number | null; paid_amount?: number | null; payment_method?: string | null;
};

/** Catatan status keanggotaan peserta (tampil di daftar, layar registrasi ulang, dan ekspor). */
export function memberNote(p: { klub_id?: string | null; klub_name?: string | null; has_athlete: boolean; has_fidi: boolean }) {
  const inKlub = Boolean(p.klub_id ?? p.klub_name);
  if (inKlub && !p.has_athlete) return { key: "unregistered", label: "Belum terdaftar sebagai atlet" } as const;
  if (p.has_athlete && !p.has_fidi) return { key: "nofidi", label: "Belum punya FIDI" } as const;
  return null;
}

/** Asal peserta untuk ditampilkan: nama klub, atau jenis + nama asal. */
export function originLabel(p: { klub_name?: string | null; origin_type: OriginType; origin_name: string | null }) {
  if (p.klub_name) return p.klub_name;
  if (p.origin_type === "perorangan") return p.origin_name ? `Perorangan · ${p.origin_name}` : "Perorangan / Umum";
  return p.origin_name || ORIGIN_TYPES[p.origin_type] || "–";
}

const CLASS_SET = new Set<string>(ATHLETE_CLASSES);
export const isClass = (v: string) => CLASS_SET.has(v);

/**
 * Kelas otomatis (sama dengan kelas atlet): umur = tahun event − tahun lahir.
 * ≤ 20 → kelas junior terdekat (10, 12, …, 20); 21–34 → 21; ≥ 35 → kelas veteran kelipatan 5 (35 … 60).
 */
export function suggestClass(gender: string | null | undefined, birthYear: number | null | undefined, eventYear: number): string | null {
  return birthYear ? classForAge(gender, eventYear - birthYear) : null;
}

/** Kelas sesuai usia (sama dengan fungsi database age_class, migrasi 6900). */
export function classForAge(gender: string | null | undefined, age: number | null | undefined): string | null {
  if (age == null || (gender !== "L" && gender !== "P") || age < 4 || age > 110) return null;
  const n = age <= 10 ? 10 : age <= 20 ? (age % 2 === 0 ? age : age + 1) : age < 35 ? 21 : Math.min(60, Math.floor(age / 5) * 5);
  return `${gender === "P" ? "W" : "M"}${n}`;
}

/** Normalisasi kelas dari teks bebas: "m 21" → "M21", "D16"/"H16" (gaya Eropa) → W16/M16. */
export function normalizeClass(v: string | null | undefined): string | null {
  if (!v) return null;
  const s = v.toUpperCase().replace(/\s+/g, "").replace(/^D(\d)/, "W$1").replace(/^H(\d)/, "M$1").replace(/^P(\d)/, "W$1").replace(/^L(\d)/, "M$1");
  // Kelas gender saja (event Men & Women, migrasi 7100).
  if (/^(MEN|MAN|PUTRA|PRIA)$/.test(s)) return "Men";
  if (/^(WOMEN|WOMAN|PUTRI|WANITA)$/.test(s)) return "Women";
  return isClass(s) ? s : null;
}

/** Jenis kelamin dari teks bebas → "L" | "P". */
export function normalizeGender(v: string | null | undefined): "L" | "P" | null {
  const s = (v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(l|lk|laki|laki-laki|laki laki|pria|putra|m|male|cowok)$/.test(s)) return "L";
  if (/^(p|pr|perempuan|wanita|putri|w|f|female|cewek)$/.test(s)) return "P";
  return null;
}

/** Tahun lahir dari "2010", "12/05/2010", "2010-05-12", "Jakarta, 12 Mei 2010". */
export function parseBirthYear(v: string | null | undefined): number | null {
  const m = (v ?? "").match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

/** Nama dinormalisasi untuk pencocokan (huruf kecil, tanpa tanda baca, spasi tunggal). */
export const normName = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** Nama klub dinormalisasi: tanpa kata umum "klub/club/orienteering/oc". */
export const normKlub = (v: string) => normName(v).replace(/\b(klub|club|orienteering|oc|komunitas)\b/g, " ").replace(/\s+/g, " ").trim();

/** WA dinormalisasi ringan: hanya angka dan +, maks 20 karakter. */
export const normPhone = (v: string | null | undefined) => {
  const s = (v ?? "").replace(/[^\d+]/g, "");
  return s ? s.slice(0, 20) : null;
};

// ---------- Impor dari teks tempel ----------

export type ImportField = "name" | "gender" | "birth" | "phone" | "klub" | "class" | "origin" | "emergency" | "bib" | "notes";
const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ["nama", "nama lengkap", "nama peserta", "nama atlet", "name", "full name"],
  gender: ["jenis kelamin", "jk", "l p", "lp", "gender", "kelamin", "sex", "putra putri"],
  birth: ["tahun lahir", "thn lahir", "tahun", "tanggal lahir", "tgl lahir", "ttl", "tempat tanggal lahir", "tempat tgl lahir", "birth", "birth year", "lahir"],
  phone: ["wa", "no wa", "nomor wa", "whatsapp", "no whatsapp", "nomor whatsapp", "hp", "no hp", "nomor hp", "telepon", "telp", "no telp", "kontak", "phone"],
  klub: ["klub", "club", "nama klub", "klub komunitas", "asal klub"],
  class: ["kelas", "class", "kategori", "kelas lomba"],
  origin: ["asal", "sekolah", "instansi", "asal sekolah", "sekolah instansi", "asal sekolah instansi", "komunitas", "kampus", "sispala", "asal instansi"],
  emergency: ["kontak darurat", "darurat", "no darurat", "nomor darurat", "emergency"],
  bib: ["nomor dada", "no dada", "bib", "nomor start", "no start"],
  notes: ["catatan", "keterangan", "ket", "notes"],
};
const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Pisah satu baris CSV/TSV dengan dukungan tanda kutip. */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"' && cur === "") q = true;
    else if (c === sep) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/**
 * Teks tempel dari Excel/Google Sheets (tab) atau CSV (koma/titik koma) → baris berlabel.
 * Baris pertama wajib judul kolom; kolom dikenali dari nama umum (Nama, Jenis kelamin, Tahun lahir, WA, Klub, Kelas, …).
 */
export function parsePastedTable(text: string): { fields: (ImportField | null)[]; headers: string[]; rows: { line: number; values: Partial<Record<ImportField, string>> }[]; error?: string } {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return { fields: [], headers: [], rows: [], error: "Tempel minimal 2 baris: judul kolom dan satu baris data." };
  const first = lines[0];
  const sep = first.includes("\t") ? "\t" : (first.split(";").length > first.split(",").length ? ";" : ",");
  const headers = splitLine(first, sep);
  const fields = headers.map((h) => {
    const n = normHeader(h);
    return (Object.keys(HEADER_ALIASES) as ImportField[]).find((f) => HEADER_ALIASES[f].includes(n)) ?? null;
  });
  if (!fields.includes("name")) return { fields, headers, rows: [], error: "Kolom Nama tidak ditemukan. Pastikan baris pertama berisi judul kolom, misalnya: Nama, Jenis kelamin, Tahun lahir, WA, Klub." };
  const rows = lines.slice(1).map((l, i) => {
    const cells = splitLine(l, sep);
    const values: Partial<Record<ImportField, string>> = {};
    fields.forEach((f, ci) => { if (f && cells[ci] && !values[f]) values[f] = cells[ci]; });
    return { line: i + 2, values };
  }).filter((r) => Object.values(r.values).some(Boolean));
  return { fields, headers, rows };
}

/** Format rupiah ringkas: 50000 → "Rp50.000". */
export const rupiah = (n: number | null | undefined) => (n == null ? "–" : `Rp${Math.round(n).toLocaleString("id-ID")}`);

/** Tagihan peserta: biaya khusus peserta, atau biaya event. */
export const amountDue = (p: { fee_amount?: number | null }, evt: { fee_amount?: number | null }) => p.fee_amount ?? evt.fee_amount ?? 0;
