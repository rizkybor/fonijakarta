import { createServerSupabase } from "@/lib/supabase/server";
import { buildCertificatesPdf, certEventFrom, certFileName, type CertPerson } from "@/lib/certificates";
import { certResultTime } from "@/lib/certTexts";
import type { EventRow } from "@/lib/validations/events";
import { fetchKlubRegistered, fetchMyRegistrations, requireKlubRegister } from "../../data";

/** Sertifikat atlet klub saya: ?pid=<peserta> atau semua yang berhak. Data dari RPC klub_registrations (hanya klub sendiri). */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const session = await requireKlubRegister();
  const { eventId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return new Response("Event tidak valid", { status: 400 });
  const supabase = await createServerSupabase();
  const [{ data: e }, { rows }, klub] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).maybeSingle(),
    fetchMyRegistrations(eventId),
    fetchKlubRegistered(session.klubId!),
  ]);
  if (!e) return new Response("Event tidak ditemukan", { status: 404 });
  const pid = new URL(request.url).searchParams.get("pid");
  const people: CertPerson[] = rows.filter((r) => r.cert_code && (!pid || r.id === pid)).map((r) => ({
    code: r.cert_code!, name: r.name, class: r.class, origin: klub.name, rank: (r.result_status ?? "ok") === "ok" ? (r.rank ?? null) : null, time: certResultTime(r.result_status, r.result_time),
  }));
  if (!people.length) return new Response("Belum ada sertifikat", { status: 404 });
  const evt = e as EventRow;
  const { ev, signers, stamp } = await certEventFrom(evt);
  const pdf = await buildCertificatesPdf(ev, people, signers, stamp);
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${certFileName(evt.title, pid ? people[0].name : klub.name)}"`, "Cache-Control": "no-store" },
  });
}
