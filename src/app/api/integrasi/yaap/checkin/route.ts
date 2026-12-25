import { createAdminSupabase } from "@/lib/supabase/admin";
import { readSignedRequest, UUID_RE } from "@/lib/yaap";

/** YAAP → SISDAT: peserta di-check-in di gate YAAP. Body: { foniEventId, participantId, checkedInAt }. */
export async function POST(request: Request) {
  const req = await readSignedRequest<{ foniEventId?: string; participantId?: string; checkedInAt?: string }>(request);
  if ("error" in req) return req.error;
  const b = req.body;
  if (!UUID_RE.test(b.foniEventId ?? "") || !UUID_RE.test(b.participantId ?? "")) return Response.json({ ok: false, error: "ID tidak valid" }, { status: 400 });
  const at = b.checkedInAt && !Number.isNaN(Date.parse(b.checkedInAt)) ? new Date(b.checkedInAt).toISOString() : null;
  const { data, error } = await createAdminSupabase().rpc("yaap_checkin", { p_event_id: b.foniEventId, p_external_ref: `yaap:${b.participantId!.toLowerCase()}`, p_at: at });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  if (data === "not_found") return Response.json({ ok: false, error: "Peserta belum tercatat di SISDAT" }, { status: 404 });
  return Response.json({ ok: true, result: data });
}
