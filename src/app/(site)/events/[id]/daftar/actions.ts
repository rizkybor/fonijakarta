"use server";

import { headers } from "next/headers";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { supabase } from "@/lib/supabase";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { registrationEmail } from "@/lib/tickets";
import { removeProof, uploadProof } from "@/lib/registrationProof";
import { normalizeClass } from "@/lib/participants";

export type PublicRegisterState = { error?: string; ok?: { name: string; code: string; mailed: boolean }; fields?: Record<string, string> } | undefined;

const ORIGINS = ["sekolah", "instansi", "komunitas", "perorangan"];

/**
 * Formulir publik event "Terbuka untuk umum" (migrasi 5900): status menunggu konfirmasi panitia.
 * Anti-spam: field jebakan (website) + jeda minimal sejak formulir dibuka + batas 10 pendaftaran/jam per IP (di database).
 */
export async function publicRegister(eventId: string, _prev: PublicRegisterState, formData: FormData): Promise<PublicRegisterState> {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const fields = Object.fromEntries(["name", "gender", "birth_year", "phone", "email", "origin_type", "origin_name", "class", "emergency"].map((k) => [k, get(k)]));
  if (get("website")) return { ok: { name: fields.name, code: "-", mailed: false } }; // bot: pura-pura berhasil
  const started = Number(get("t"));
  if (!started || Date.now() - started < 4000) return { error: "Formulir dikirim terlalu cepat. Periksa kembali isian Anda lalu kirim ulang.", fields };
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return { error: "Event tidak valid.", fields };
  if (fields.name.length < 2) return { error: "Isi nama lengkap.", fields };
  if (fields.gender !== "L" && fields.gender !== "P") return { error: "Pilih jenis kelamin.", fields };
  const by = Number(fields.birth_year);
  if (!Number.isInteger(by) || by < 1930 || by > new Date().getFullYear()) return { error: "Tahun lahir tidak valid.", fields };
  if (!/^(\+?62|0)8\d{7,12}$/.test(fields.phone.replace(/[\s-]/g, ""))) return { error: "Nomor WhatsApp tidak valid (mis. 0812xxxxxxx).", fields };
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return { error: "Email tidak valid.", fields };
  if (!ORIGINS.includes(fields.origin_type)) return { error: "Pilih asal peserta.", fields };
  if (fields.origin_type !== "perorangan" && fields.origin_name.length < 2) return { error: "Isi nama sekolah / instansi / komunitas.", fields };
  if (get("agree") !== "on") return { error: "Centang persetujuan penggunaan data.", fields };

  const ip = await clientIp();
  const proof = await uploadProof(eventId, formData.get("proof"));
  if (proof?.error) return { error: proof.error, fields };

  const admin = createAdminSupabase();
  const { data, error } = await admin.rpc("public_register", {
    p_event_id: eventId, p_name: fields.name, p_gender: fields.gender, p_birth_year: by, p_phone: fields.phone.replace(/[\s-]/g, ""),
    p_email: fields.email || null, p_origin_type: fields.origin_type, p_origin_name: fields.origin_name || null,
    p_class: normalizeClass(fields.class), p_emergency: fields.emergency || null, p_proof: proof?.path ?? null, p_ip: ip,
  });
  if (error) {
    await removeProof(proof?.path);
    return { error: /public_register/.test(error.message) ? "Pendaftaran online belum aktif. Hubungi panitia." : error.message, fields };
  }
  const row = (Array.isArray(data) ? data[0] : data) as { id: string; ticket_code: string } | null;
  const code = row?.ticket_code ?? "-";

  const mailed = await sendReceipt(eventId, fields.email, fields.name, code);
  return { ok: { name: fields.name, code, mailed } };
}

/** Email tanda terima pendaftaran (status menunggu konfirmasi panitia). */
async function sendReceipt(eventId: string, email: string | null | undefined, name: string, code: string): Promise<boolean> {
  if (!email || !mailConfigured()) return false;
  const { data: ev } = await supabase.from("events").select("title, date, starts_at, location, is_paid, fee_amount, payment_info, onsite_payment").eq("id", eventId).maybeSingle();
  if (!ev) return false;
  const mail = registrationEmail(
    { title: ev.title, when: ev.date ?? ev.starts_at ?? "", location: ev.location, fee: ev.is_paid ? { amount: ev.fee_amount ?? 0, info: ev.payment_info, onsite: ev.onsite_payment !== false } : null },
    name, "received", { code });
  return !(await sendMail({ to: [email], subject: mail.subject, html: mail.html, text: mail.text })).error;
}

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "?").trim().slice(0, 64);
}

const FIDI_RE = /^(FIDI[-\s]?)?[A-Z][-\s]?[A-Z0-9]{1,4}[-\s]?\d{3,6}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const fidiSetupMissing = (msg: string) => /fidi_check|public_register_fidi|fidi_match|does not exist|schema cache/i.test(msg);

export type FidiPreview = { name: string; klub: string | null; gender: "L" | "P"; className: string | null; already: boolean };
export type FidiCheckResult = { error?: string; preview?: FidiPreview };

/**
 * Jalur FiDi (migrasi 8200) langkah 1: cocokkan nomor FiDi + tanggal lahir, tampilkan nama/klub/kelas.
 * Tidak mengembalikan WA/email/tanggal lahir. Percobaan gagal dibatasi per IP di database.
 */
export async function checkFidi(eventId: string, memberNo: string, birthDate: string): Promise<FidiCheckResult> {
  const no = memberNo.trim();
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return { error: "Event tidak valid." };
  if (!FIDI_RE.test(no)) return { error: "Format nomor FiDi tidak valid (contoh: FIDI-A-P-00012)." };
  if (!DATE_RE.test(birthDate)) return { error: "Isi tanggal lahir." };
  const { data, error } = await createAdminSupabase().rpc("fidi_check", { p_event_id: eventId, p_member_no: no, p_birth_date: birthDate, p_ip: await clientIp() });
  if (error) return { error: fidiSetupMissing(error.message) ? "Jalur FiDi belum aktif. Gunakan jalur Non FiDi atau hubungi panitia." : error.message };
  const row = (Array.isArray(data) ? data[0] : data) as { name: string | null; klub_name: string | null; gender: "L" | "P" | null; class: string | null; already: boolean; err: string | null } | null;
  if (!row || row.err || !row.name || !row.gender) return { error: row?.err ?? "Data FiDi tidak ditemukan." };
  return { preview: { name: row.name, klub: row.klub_name, gender: row.gender, className: row.class, already: row.already } };
}

export type FidiRegisterState = { error?: string; ok?: { name: string; code: string; mailed: boolean } } | undefined;

/** Jalur FiDi langkah 2: simpan pendaftaran (menunggu konfirmasi panitia), data atlet diambil dari SISDAT. */
export async function fidiRegister(eventId: string, _prev: FidiRegisterState, formData: FormData): Promise<FidiRegisterState> {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  if (get("website")) return { ok: { name: "-", code: "-", mailed: false } };
  const started = Number(get("t"));
  if (!started || Date.now() - started < 3000) return { error: "Formulir dikirim terlalu cepat. Coba kirim ulang." };
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return { error: "Event tidak valid." };
  const no = get("member_no"), birth = get("birth_date"), email = get("email");
  if (!FIDI_RE.test(no) || !DATE_RE.test(birth)) return { error: "Periksa kembali nomor FiDi dan tanggal lahir." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email tidak valid." };
  if (get("agree") !== "on") return { error: "Centang persetujuan penggunaan data." };

  const ip = await clientIp();
  const proof = await uploadProof(eventId, formData.get("proof"));
  if (proof?.error) return { error: proof.error };
  const { data, error } = await createAdminSupabase().rpc("public_register_fidi", {
    p_event_id: eventId, p_member_no: no, p_birth_date: birth, p_email: email || null, p_proof: proof?.path ?? null, p_ip: ip,
  });
  const row = (Array.isArray(data) ? data[0] : data) as { id: string | null; ticket_code: string | null; name: string | null; email: string | null; err: string | null } | null;
  if (error || !row || row.err || !row.id) {
    await removeProof(proof?.path);
    if (error) return { error: fidiSetupMissing(error.message) ? "Jalur FiDi belum aktif. Gunakan jalur Non FiDi atau hubungi panitia." : error.message };
    return { error: row?.err ?? "Pendaftaran gagal. Coba lagi." };
  }
  const code = row.ticket_code ?? "-";
  const mailed = await sendReceipt(eventId, row.email, row.name ?? "", code);
  return { ok: { name: row.name ?? "", code, mailed } };
}
