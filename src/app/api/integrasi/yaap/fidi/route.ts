import { createAdminSupabase } from "@/lib/supabase/admin";
import { readSignedRequest, signFidiToken, UUID_RE } from "@/lib/yaap";

/**
 * YAAP → SISDAT: verifikasi FiDi (nomor + tanggal lahir) untuk pendaftaran di YAAP.
 * Body: { foniEventId, yaapEventId, memberNo, birthDate (YYYY-MM-DD), clientIp }.
 * Hanya nama, klub, jenis kelamin & kelas yang dikembalikan + token bertanda tangan (berisi id atlet) untuk dikirim
 * balik saat pembayaran lunas. Batas percobaan gagal per IP pembeli (fidi_lookup_log, awalan "yaap:").
 */
export async function POST(request: Request) {
  const req = await readSignedRequest<{ foniEventId?: string; yaapEventId?: string; memberNo?: string; birthDate?: string; clientIp?: string }>(request);
  if ("error" in req) return req.error;
  const b = req.body;
  if (!UUID_RE.test(b.foniEventId ?? "") || !UUID_RE.test(b.yaapEventId ?? "")) return Response.json({ ok: false, error: "ID event tidak valid" }, { status: 400 });
  const memberNo = String(b.memberNo ?? "").trim().slice(0, 30);
  if (!/^(FIDI[-\s]?)?[A-Z][-\s]?[A-Z0-9]{1,4}[-\s]?\d{3,6}$/i.test(memberNo)) return Response.json({ ok: false, error: "Format nomor FiDi tidak valid (contoh: FIDI-A-P-00012)" }, { status: 422 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.birthDate ?? "")) return Response.json({ ok: false, error: "Tanggal lahir tidak valid" }, { status: 422 });
  const ip = `yaap:${String(b.clientIp ?? "?").slice(0, 58)}`;

  const admin = createAdminSupabase();
  const { data: linkErr } = await admin.rpc("yaap_event_error", { p_event_id: b.foniEventId, p_yaap_event_id: b.yaapEventId });
  if (linkErr) return Response.json({ ok: false, error: linkErr }, { status: 422 });
  const { data, error } = await admin.rpc("yaap_fidi_check", { p_event_id: b.foniEventId, p_member_no: memberNo, p_birth_date: b.birthDate, p_ip: ip });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const row = (Array.isArray(data) ? data[0] : data) as { athlete_id: string | null; member_no: string | null; name: string | null; klub_name: string | null; gender: "L" | "P" | null; class: string | null; already: boolean; err: string | null } | null;
  if (!row || row.err || !row.athlete_id) return Response.json({ ok: false, error: row?.err ?? "Data FiDi tidak ditemukan" }, { status: 422 });
  return Response.json({
    ok: true, name: row.name, klub: row.klub_name, gender: row.gender, className: row.class, already: row.already,
    memberNo: row.member_no, token: signFidiToken(b.foniEventId!, row.athlete_id),
  });
}
