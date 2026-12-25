import { createAdminSupabase } from "@/lib/supabase/admin";
import { readSignedRequest, UUID_RE } from "@/lib/yaap";

/**
 * YAAP → SISDAT: periksa tautan event sebelum YAAP menyimpannya (POST bertanda tangan, lihat lib/yaap).
 * Body: { foniEventId, yaapEventId, isFree }. Dipanggil saat menautkan & setiap event YAAP diubah (status gratis/berbayar). Mengembalikan judul, tanggal & kelas yang dibuka (untuk kategori YAAP).
 */
export async function POST(request: Request) {
  const req = await readSignedRequest<{ foniEventId?: string; yaapEventId?: string; isFree?: boolean }>(request);
  if ("error" in req) return req.error;
  const { foniEventId, yaapEventId } = req.body;
  if (!UUID_RE.test(foniEventId ?? "") || !UUID_RE.test(yaapEventId ?? "")) return Response.json({ ok: false, error: "ID event tidak valid" }, { status: 400 });

  const admin = createAdminSupabase();
  const { data: err, error } = await admin.rpc("yaap_event_error", { p_event_id: foniEventId, p_yaap_event_id: yaapEventId });
  if (error) return Response.json({ ok: false, error: /yaap_event_error/.test(error.message) ? "Integrasi belum aktif di SISDAT (migrasi 8300)" : error.message }, { status: 500 });
  if (err) return Response.json({ ok: false, error: err }, { status: 422 });
  // Status gratis/berbayar event YAAP: event berbayar menutup jalur akun klub (trigger migrasi 8300).
  await admin.from("events").update({ yaap_paid: req.body.isFree !== true }).eq("id", foniEventId);
  const { data: ev } = await admin.from("events").select("id, title, starts_at, ends_at, location, classes").eq("id", foniEventId).maybeSingle();
  if (!ev) return Response.json({ ok: false, error: "Event SISDAT tidak ditemukan" }, { status: 404 });
  return Response.json({ ok: true, event: { id: ev.id, title: ev.title, startsAt: ev.starts_at, endsAt: ev.ends_at, location: ev.location, classes: ev.classes ?? [] } });
}
