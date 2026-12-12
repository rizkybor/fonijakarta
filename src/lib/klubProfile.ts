import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Syarat profil klub lengkap sebelum Pengurus Cabang menambah atlet / akun klub mengajukan atlet baru:
 * bagian "Profil & kontak" dan "Susunan pengurus klub" di form klub harus terisi semua.
 * Isian "-" atau "–" dianggap kosong.
 */
export const KLUB_REQUIRED = [
  ["founded_at", "Tanggal berdiri"],
  ["phone", "Nomor kontak klub"],
  ["address", "Alamat sekretariat"],
  ["email", "Email resmi klub"],
  ["officer_period_start", "Periode mulai"],
  ["officer_period_end", "Periode selesai"],
  ["chair_name", "Nama ketua"],
  ["chair_phone", "WhatsApp ketua"],
  ["secretary_name", "Nama sekretaris"],
  ["secretary_phone", "WhatsApp sekretaris"],
  ["treasurer_name", "Nama bendahara"],
  ["treasurer_phone", "WhatsApp bendahara"],
] as const;

export type KlubProfileFields = Partial<Record<(typeof KLUB_REQUIRED)[number][0], string | number | null | undefined>>;

const blank = (v: unknown) => { const s = String(v ?? "").trim(); return s === "" || /^[-–—.]+$/.test(s); };

/** Label kolom profil klub yang masih kosong; array kosong = lengkap. */
export function klubMissing(k: KlubProfileFields): string[] {
  return KLUB_REQUIRED.filter(([key]) => blank(k[key])).map(([, label]) => label);
}

/** Baca profil klub + nomor WhatsApp pengurus (klub_private, tunduk RLS) lalu hitung kolom yang kurang. */
export async function fetchKlubMissing(supabase: SupabaseClient, klubId: string): Promise<string[]> {
  const [{ data: k }, { data: p }] = await Promise.all([
    supabase.from("klub").select("founded_at, phone, address, email, officer_period_start, officer_period_end, chair_name, secretary_name, treasurer_name").eq("id", klubId).maybeSingle(),
    supabase.from("klub_private").select("chair_phone, secretary_phone, treasurer_phone").eq("klub_id", klubId).maybeSingle(),
  ]);
  return klubMissing({ ...(k ?? {}), ...(p ?? {}) } as KlubProfileFields);
}

/** Pesan blokir untuk action / halaman. */
export const klubIncompleteMsg = (missing: string[], who: "cabang" | "klub") =>
  `Profil klub belum lengkap, jadi atlet belum bisa ${who === "klub" ? "diajukan" : "ditambahkan"}. Lengkapi dulu: ${missing.join(", ")}.`;
