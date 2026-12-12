import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Syarat profil klub lengkap sebelum Pengurus Cabang menambah atlet / akun klub mengajukan atlet baru:
 * bagian "Profil & kontak" terisi semua, dan "Susunan pengurus klub" minimal periode + nama ketua, sekretaris,
 * bendahara (nomor WhatsApp pengurus boleh kosong). Isian "-" atau "–" dianggap kosong.
 */
export const KLUB_REQUIRED = [
  ["founded_at", "Tanggal berdiri"],
  ["phone", "Nomor kontak klub"],
  ["address", "Alamat sekretariat"],
  ["email", "Email resmi klub"],
  ["officer_period_start", "Periode mulai"],
  ["officer_period_end", "Periode selesai"],
  ["chair_name", "Nama ketua"],
  ["secretary_name", "Nama sekretaris"],
  ["treasurer_name", "Nama bendahara"],
] as const;

export type KlubProfileFields = Partial<Record<(typeof KLUB_REQUIRED)[number][0], string | number | null | undefined>>;

const blank = (v: unknown) => { const s = String(v ?? "").trim(); return s === "" || /^[-–—.]+$/.test(s); };

/** Label kolom profil klub yang masih kosong; array kosong = lengkap. */
export function klubMissing(k: KlubProfileFields): string[] {
  return KLUB_REQUIRED.filter(([key]) => blank(k[key])).map(([, label]) => label);
}

/** Baca profil klub lalu hitung kolom yang kurang. */
export async function fetchKlubMissing(supabase: SupabaseClient, klubId: string): Promise<string[]> {
  const { data: k } = await supabase.from("klub")
    .select("founded_at, phone, address, email, officer_period_start, officer_period_end, chair_name, secretary_name, treasurer_name")
    .eq("id", klubId).maybeSingle();
  return klubMissing((k ?? {}) as KlubProfileFields);
}

/** Pesan blokir untuk action / halaman. */
export const klubIncompleteMsg = (missing: string[], who: "cabang" | "klub") =>
  `Profil klub belum lengkap, jadi atlet belum bisa ${who === "klub" ? "diajukan" : "ditambahkan"}. Lengkapi dulu: ${missing.join(", ")}.`;
