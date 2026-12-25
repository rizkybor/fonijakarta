import { revalidatePath } from "next/cache";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { readSignedRequest, UUID_RE, verifyFidiToken } from "@/lib/yaap";

type Body = {
  foniEventId?: string; yaapEventId?: string; participantId?: string; fidiToken?: string | null;
  fullName?: string; gender?: string | null; birthYear?: number | null; className?: string | null;
  email?: string | null; phone?: string | null; bib?: string | null; amount?: number; paymentChannel?: string | null;
  paymentRef?: string | null; paidAt?: string | null;
};

/**
 * YAAP → SISDAT: peserta yang SUDAH LUNAS di YAAP (dipanggil setelah konfirmasi pembayaran; aman dikirim ulang).
 * Jalur FiDi wajib membawa fidiToken dari /fidi; tanpa token dicatat sebagai Non FiDi.
 */
export async function POST(request: Request) {
  const req = await readSignedRequest<Body>(request);
  if ("error" in req) return req.error;
  const b = req.body;
  if (!UUID_RE.test(b.foniEventId ?? "") || !UUID_RE.test(b.yaapEventId ?? "") || !UUID_RE.test(b.participantId ?? "")) {
    return Response.json({ ok: false, error: "ID tidak valid" }, { status: 400 });
  }
  let athleteId: string | null = null;
  if (b.fidiToken) {
    athleteId = verifyFidiToken(b.fidiToken, b.foniEventId!);
    if (!athleteId) return Response.json({ ok: false, error: "Token FiDi tidak sah atau kedaluwarsa" }, { status: 422 });
  }
  const paidAt = b.paidAt && !Number.isNaN(Date.parse(b.paidAt)) ? new Date(b.paidAt).toISOString() : null;
  const by = Number.isInteger(b.birthYear) ? b.birthYear : null;

  const { data, error } = await createAdminSupabase().rpc("yaap_register", {
    p_event_id: b.foniEventId, p_yaap_event_id: b.yaapEventId, p_external_ref: `yaap:${b.participantId!.toLowerCase()}`, p_athlete_id: athleteId,
    p_name: String(b.fullName ?? "").slice(0, 120), p_gender: b.gender === "L" || b.gender === "P" ? b.gender : null, p_birth_year: by,
    p_class: b.className ? String(b.className).slice(0, 10) : null, p_email: b.email ? String(b.email).slice(0, 160) : null,
    p_phone: b.phone ? String(b.phone).slice(0, 30) : null, p_bib: b.bib ? String(b.bib).slice(0, 40) : null,
    p_amount: Math.max(0, Math.round(Number(b.amount) || 0)), p_channel: b.paymentChannel ?? null,
    p_payment_ref: b.paymentRef ? String(b.paymentRef).slice(0, 150) : null, p_paid_at: paidAt,
  });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const row = (Array.isArray(data) ? data[0] : data) as { id: string | null; created: boolean; err: string | null } | null;
  if (!row || row.err || !row.id) return Response.json({ ok: false, error: row?.err ?? "Gagal menyimpan peserta" }, { status: 422 });
  revalidatePath(`/admin/peserta/${b.foniEventId}`);
  return Response.json({ ok: true, id: row.id, created: row.created });
}
