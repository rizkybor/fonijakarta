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

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "?").trim().slice(0, 64);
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

  let mailed = false;
  if (fields.email && mailConfigured()) {
    const { data: ev } = await supabase.from("events").select("title, date, starts_at, location, is_paid, fee_amount, payment_info, onsite_payment").eq("id", eventId).maybeSingle();
    if (ev) {
      const mail = registrationEmail(
        { title: ev.title, when: ev.date ?? ev.starts_at ?? "", location: ev.location, fee: ev.is_paid ? { amount: ev.fee_amount ?? 0, info: ev.payment_info, onsite: ev.onsite_payment !== false } : null },
        fields.name, "received", { code });
      mailed = !(await sendMail({ to: [fields.email], subject: mail.subject, html: mail.html, text: mail.text })).error;
    }
  }
  return { ok: { name: fields.name, code, mailed } };
}
