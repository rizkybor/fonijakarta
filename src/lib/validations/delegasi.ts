import { z } from "zod";
import { optionalText } from "./parse";

export const DELEGATION_STATUS = {
  draft: { label: "Draf", tone: "neutral" },
  final: { label: "Final", tone: "info" },
  completed: { label: "Selesai", tone: "success" },
} as const;
export type DelegationStatus = keyof typeof DELEGATION_STATUS;

export const RESULT_STATUS = {
  pending: "Belum ada hasil",
  finish: "Finish",
  dnf: "DNF (tidak selesai)",
  dsq: "DSQ (diskualifikasi)",
  dns: "DNS (tidak start)",
} as const;
export type ResultStatus = keyof typeof RESULT_STATUS;

const isoDate = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullable());

export const delegationSchema = z
  .object({
    name: z.string().trim().min(3, "Nama agenda minimal 3 karakter.").max(150),
    event_id: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^[0-9a-f-]{36}$/i, "Event tidak valid.").nullable()),
    organizer: optionalText(120),
    location: optionalText(150),
    starts_at: isoDate,
    ends_at: isoDate,
    status: z.enum(["draft", "final", "completed"]),
    notes: optionalText(2000),
  })
  .refine((d) => !d.ends_at || !d.starts_at || d.ends_at >= d.starts_at, { path: ["ends_at"], message: "Tanggal selesai harus setelah tanggal mulai." });
export type DelegationInput = z.infer<typeof delegationSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori wajib diisi.").max(60),
  class: z.string().trim().min(1, "Kelas wajib diisi.").max(20).toUpperCase(),
});

/** Waktu tempuh "HH:MM:SS" atau "MM:SS" (opsional). */
export const timeSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().regex(/^(\d{1,2}:)?\d{1,2}:\d{2}$/, "Format waktu HH:MM:SS atau MM:SS.").nullable(),
);
export const resultSchema = z.object({
  result_status: z.enum(["pending", "finish", "dnf", "dsq", "dns"]),
  result_time: timeSchema,
  result_rank: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number({ message: "Harus angka." }).int().min(1, "Peringkat mulai dari 1.").nullable()),
  bib: optionalText(20),
  notes: optionalText(300),
});
export type ResultInput = z.infer<typeof resultSchema>;

export type DelegationRow = {
  id: string; event_id: string | null; name: string; organizer: string | null; location: string | null;
  starts_at: string | null; ends_at: string | null; status: DelegationStatus; notes: string | null; created_at: string; updated_at: string;
  events?: { title: string } | null;
};
export type CategoryRow = { id: string; delegation_id: string; name: string; class: string; sort_order: number };
export type DelegationAthleteRow = {
  id: string; delegation_id: string; category_id: string; athlete_id: string; bib: string | null;
  result_status: ResultStatus; result_time: string | null; result_rank: number | null; notes: string | null;
  athletes?: { id: string; name: string; gender: string; class: string; photo: string | null; klub: { name: string; region: string } | null } | null;
};

/** Normalisasi "MM:SS" -> "00:MM:SS" untuk kolom interval. */
export function normalizeTime(t: string | null): string | null {
  if (!t) return null;
  const parts = t.split(":").map((p) => p.padStart(2, "0"));
  return parts.length === 2 ? `00:${parts[0]}:${parts[1]}` : parts.join(":");
}
