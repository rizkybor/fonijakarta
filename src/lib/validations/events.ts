import { z } from "zod";
import { checkbox, optionalText, optionalUrl } from "./parse";
import { eventClassList } from "@/lib/eventClasses";

export const EVENT_STATUSES = [
  { value: "registration_open", label: "Pendaftaran dibuka" },
  { value: "upcoming", label: "Akan datang" },
  { value: "ongoing", label: "Sedang berlangsung" },
  { value: "completed", label: "Selesai" },
] as const;

export const EVENT_CATEGORIES = ["Event", "Workshop"] as const;

export const EVENT_TYPES = [
  "Sprint Distance", "Middle Distance", "Long Distance", "Relay", "Multi Event",
  "Workshop & Pelatihan", "Training & Sertifikasi", "Klinik Teknis", "Seleksi", "Lainnya",
] as const;

/** Kontak informasi event: label bebas (mis. "WhatsApp Humas (Ferry)") + nilai (nomor/email/tautan). */
export type EventContact = { label: string; value: string };
export const EVENT_CONTACT_MAX = 5;
const contactsSchema = z.preprocess(
  (v) => {
    if (typeof v !== "string" || !v.trim()) return [];
    try { return JSON.parse(v); } catch { return v; }
  },
  z.array(z.object({ label: z.string().trim().max(60, "Label kontak maks 60 karakter."), value: z.string().trim().max(120, "Kontak maks 120 karakter.") }), { message: "Daftar kontak tidak valid." })
    .transform((a) => a.filter((c) => c.value).map((c) => ({ label: c.label || "WhatsApp", value: c.value })))
    .pipe(z.array(z.object({ label: z.string(), value: z.string() })).max(EVENT_CONTACT_MAX, `Maksimal ${EVENT_CONTACT_MAX} kontak.`)),
);

/** Nomor telepon Indonesia → tautan wa.me (0812… / +62 812… / 62812…); selain itu null. */
export function whatsappHref(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  if (!/^(\+?62|0)8\d{7,12}$/.test(digits)) return null;
  return `https://wa.me/${digits.replace(/^\+/, "").replace(/^0/, "62")}`;
}

export const EVENT_DESCRIPTION_MAX = 5000;

/** Sertifikat (migrasi 6000, 8000): opsional per event; bawaan tanpa sertifikat. Di form diatur lewat dua sakelar (Juara / Peserta). */
export const CERTIFICATE_MODES = [
  { value: "none", label: "Tanpa sertifikat" },
  { value: "attendees", label: "Sertifikat juara + sertifikat peserta" },
  { value: "winners", label: "Hanya sertifikat juara" },
  { value: "participants", label: "Hanya sertifikat peserta" },
] as const;
export type CertificateMode = (typeof CERTIFICATE_MODES)[number]["value"];
export type CertSigner = { name: string; title: string; signature: string | null };
export const RESULT_STATUSES = { ok: "OK", dnf: "DNF (tidak finis)", dsq: "DSQ (diskualifikasi)", mp: "MP (pos terlewat)", dns: "DNS (tidak start)" } as const;
export type ResultStatus = keyof typeof RESULT_STATUSES;

/** Persetujuan event milik Cabang/Klub (migrasi 5800). Event Pengprov selalu "approved". */
export const APPROVAL_STATUSES = {
  draft: { label: "Draf", tone: "neutral" },
  pending: { label: "Menunggu persetujuan", tone: "warning" },
  approved: { label: "Disetujui", tone: "success" },
  rejected: { label: "Ditolak", tone: "danger" },
} as const;
export type ApprovalStatus = keyof typeof APPROVAL_STATUSES;

/** Jenis pendaftaran peserta (migrasi 5500). "internal" hanya untuk event milik klub. */
export const REGISTRATION_MODES = [
  { value: "antar_klub", label: "Antar klub FONI", hint: "Peserta dari klub FONI berstatus terdaftar. Atlet yang belum terdaftar di SISDAT tetap boleh, dengan catatan; peserta tanpa klub boleh ditambahkan pengurus dan ditandai Tanpa klub." },
  { value: "umum", label: "Terbuka untuk umum", hint: "Siapa saja boleh ikut: klub, sekolah/Sispala, instansi, komunitas, atau perorangan. Klub dan FIDI tidak wajib." },
  { value: "internal", label: "Internal klub penyelenggara", hint: "Hanya atlet klub penyelenggara (untuk event milik klub)." },
] as const;
export type RegistrationMode = (typeof REGISTRATION_MODES)[number]["value"];

/** Nominal rupiah opsional: "50.000", "Rp 50.000", "50000" → 50000; kosong → null. */
export const optionalAmount = () =>
  z.preprocess(
    (v) => { if (typeof v !== "string") return v ?? null; const d = v.replace(/[^\d]/g, ""); return d ? Number(d) : null; },
    z.number().int().min(0).max(100_000_000, "Nominal terlalu besar.").nullable(),
  );

export const PAYMENT_STATUSES = {
  unpaid: { label: "Belum bayar", tone: "danger" },
  paid: { label: "Lunas", tone: "success" },
  waived: { label: "Dibebaskan", tone: "neutral" },
} as const;
export type PaymentStatus = keyof typeof PAYMENT_STATUSES;
export const PAYMENT_METHODS = { tunai: "Tunai", transfer: "Transfer", qris: "QRIS", lainnya: "Lainnya" } as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

const isoDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.");

export const eventSchema = z
  .object({
    title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(200),
    starts_at: isoDate,
    ends_at: z.preprocess((v) => (v === "" ? null : v), isoDate.nullable()),
    location: z.string().trim().min(2, "Lokasi wajib diisi.").max(200),
    type: z.string().trim().min(2, "Tipe wajib diisi.").max(80),
    category: z.enum(EVENT_CATEGORIES, { message: "Pilih kategori." }),
    status: z.enum(["registration_open", "upcoming", "ongoing", "completed"], { message: "Pilih status." }),
    image: optionalUrl(),
    registration_link: optionalUrl(),
    organizer: optionalText(120),
    description: optionalText(EVENT_DESCRIPTION_MAX),
    contacts: contactsSchema,
    show_in_calendar: checkbox(),
    registration_mode: z.enum(["antar_klub", "umum", "internal"]).default("antar_klub"),
    /** Tautan event Sports di YAAP (migrasi 8300): ID atau tautan halaman event YAAP; kosong = tanpa YAAP. */
    yaap_event_id: z.preprocess((v) => {
      if (typeof v !== "string" || !v.trim()) return null;
      const m = v.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      return m ? m[0].toLowerCase() : v.trim();
    }, z.string().regex(/^[0-9a-f-]{36}$/, "Tempel ID atau tautan event YAAP yang valid.").nullable()),
    is_paid: z.preprocess((v) => v === "1" || v === "true" || v === true, z.boolean()),
    fee_amount: optionalAmount(),
    payment_info: optionalText(1000),
    onsite_payment: checkbox(),
    registration_deadline: z.preprocess((v) => (v === "" || v == null ? null : v), isoDate.nullable()),
    certificate_mode: z.enum(["none", "attendees", "winners", "participants"]).default("none"),
    certificate_top: z.preprocess((v) => (v === "" || v == null ? 3 : Number(v)), z.number().int().min(1, "Minimal juara 1.").max(10, "Maksimal 10.")),
    /** Kelas yang dibuka (migrasi 6700): "M18,W18,…"; kosong / semua = tidak dibatasi (null). */
    classes: z.preprocess((v) => (typeof v === "string" ? v.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean) : []),
      z.array(z.string().regex(/^([MW]\d{2}|Men|Women)$/, "Kelas tidak valid.")).max(30)).transform((a) => eventClassList(a)),
    /** Relay (migrasi 7200): tim min 3 atlet; "same" = satu kelas, "mix" = campur kelas. */
    relay_enabled: checkbox(),
    /** Daftar pengambilan (migrasi 7900): tampilkan ekspor PDF Racepack / Konsumsi di halaman peserta. */
    pickup_racepack: checkbox(),
    pickup_konsumsi: checkbox(),
    relay_class_mode: z.enum(["same", "mix"]).default("same"),
    relay_min: z.preprocess((v) => (v === "" || v == null ? 3 : Number(v)), z.number().int().min(3, "Minimal 3 atlet per tim.").max(20, "Maksimal 20.")),
    relay_max: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(3, "Minimal 3.").max(20, "Maksimal 20.").nullable()),
    quota: z.preprocess((v) => { if (typeof v !== "string") return v ?? null; const d = v.replace(/[^\d]/g, ""); return d ? Number(d) : null; },
      z.number().int().min(1, "Kuota minimal 1.").max(100_000, "Kuota terlalu besar.").nullable()),
  })
  .refine((d) => !d.relay_enabled || d.relay_max == null || d.relay_max >= d.relay_min, { path: ["relay_max"], message: "Maksimal anggota tidak boleh kurang dari minimal." })
  .refine((d) => !d.is_paid || (d.fee_amount ?? 0) > 0, { path: ["fee_amount"], message: "Isi biaya pendaftaran per peserta." })
  .refine((d) => !d.registration_deadline || d.registration_deadline <= (d.ends_at ?? d.starts_at), { path: ["registration_deadline"], message: "Batas pendaftaran tidak boleh setelah event selesai." })
  .refine((d) => !d.ends_at || d.ends_at >= d.starts_at, {
    path: ["ends_at"],
    message: "Tanggal selesai harus setelah tanggal mulai.",
  });

export type EventInput = z.infer<typeof eventSchema>;

/** Fasilitas pendaftaran online (formulir umum & jalur FiDi) untuk event milik klub; disetujui Pengurus Provinsi. */
export type OnlineRegistration = "off" | "requested" | "approved" | "rejected";
export const ONLINE_REGISTRATION_LABEL: Record<OnlineRegistration, string> = {
  off: "Tidak diajukan", requested: "Menunggu persetujuan Pengprov", approved: "Disetujui", rejected: "Ditolak",
};
/** Event milik klub butuh fasilitas yang disetujui; event Pengprov/Pengcab selalu boleh. */
export const onlineRegistrationOk = (e: { owner_level?: string | null; online_registration?: string | null }) =>
  (e.owner_level ?? "provinsi") !== "klub" || e.online_registration === "approved";

export type EventRow = {
  id: string;
  title: string;
  date: string;
  starts_at: string | null;
  ends_at: string | null;
  location: string;
  type: string;
  category: string;
  status: string;
  image: string | null;
  registration_link: string | null;
  organizer: string | null;
  description: string | null;
  contacts: EventContact[] | null;
  show_in_calendar?: boolean | null;
  registration_mode?: RegistrationMode | null;
  owner_level?: "provinsi" | "cabang" | "klub" | null;
  owner_region?: string | null;
  owner_klub_id?: string | null;
  approval_status?: ApprovalStatus | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  /** Fasilitas pendaftaran online event klub (migrasi 8200). */
  online_registration?: OnlineRegistration | null;
  online_registration_note?: string | null;
  yaap_event_id?: string | null;
  online_registration_requested_at?: string | null;
  online_registration_reviewed_at?: string | null;
  is_paid?: boolean | null;
  fee_amount?: number | null;
  payment_info?: string | null;
  onsite_payment?: boolean | null;
  registration_deadline?: string | null;
  quota?: number | null;
  classes?: string[] | null;
  relay_enabled?: boolean | null;
  pickup_racepack?: boolean | null;
  pickup_konsumsi?: boolean | null;
  relay_class_mode?: "same" | "mix" | null;
  relay_min?: number | null;
  relay_max?: number | null;
  certificate_mode?: CertificateMode | null;
  certificate_top?: number | null;
  /** Teks sertifikat yang diubah panitia (migrasi 8000); lihat lib/certTexts. */
  cert_texts?: Record<string, unknown> | null;
  /** Pakai tanda tangan Ketua Umum / stempel dari Pengaturan sertifikat (migrasi 8000). */
  cert_default_signer?: boolean | null;
  cert_stamp?: boolean | null;
  cert_signers?: CertSigner[] | null;
  point_system_ids?: string[] | null;
  results_published_at?: string | null;
  is_past: boolean;
  created_at: string;
  updated_at: string;
};
