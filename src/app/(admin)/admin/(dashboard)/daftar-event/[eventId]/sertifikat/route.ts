import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { buildCertificatesPdf, certEventFrom, certFileName, logCertDownload, personFromRegistry, type CertRegistryRow } from "@/lib/certificates";
import type { EventRow } from "@/lib/validations/events";
import { fetchMyRegistrations, requireKlubRegister } from "../../data";

/**
 * Sertifikat atlet klub saya: ?pid=<peserta> atau semua yang berhak.
 * Peserta dari RPC klub_registrations (hanya klub sendiri); isi sertifikat dari register (migrasi 8100),
 * dibaca dengan admin client karena klub tidak punya akses baca register — hanya kode milik peserta klub ini.
 */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const session = await requireKlubRegister();
  const { eventId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return new Response("Event tidak valid", { status: 400 });
  const supabase = await createServerSupabase();
  const [{ data: e }, { rows }] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).maybeSingle(),
    fetchMyRegistrations(eventId),
  ]);
  if (!e) return new Response("Event tidak ditemukan", { status: 404 });
  const evt = e as EventRow;
  if (!evt.results_published_at) return new Response("Hasil belum diterbitkan", { status: 409 });
  const pid = new URL(request.url).searchParams.get("pid");
  const codes = rows.filter((r) => r.cert_code && (!pid || r.id === pid)).map((r) => r.cert_code!);
  if (!codes.length) return new Response("Belum ada sertifikat", { status: 404 });
  const { data, error } = await createAdminSupabase().from("certificate_registry").select("*")
    .eq("event_id", eventId).eq("status", "valid").in("code", codes).order("class").order("rank").order("name");
  if (error) return new Response(/certificate_registry/.test(error.message) ? "Register sertifikat belum aktif." : error.message, { status: 500 });
  const reg = (data ?? []) as CertRegistryRow[];
  if (!reg.length) return new Response("Belum ada sertifikat", { status: 404 });
  const { ev, signers, stamp } = await certEventFrom(evt);
  const pdf = await buildCertificatesPdf(ev, reg.map(personFromRegistry), signers, stamp);
  await logCertDownload(supabase, eventId, reg.map((r) => r.code), "klub");
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${certFileName(evt.title, pid ? reg[0].name : session.klubName ?? "klub")}"`, "Cache-Control": "no-store" },
  });
}
