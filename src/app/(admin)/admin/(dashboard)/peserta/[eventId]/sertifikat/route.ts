import { createServerSupabase } from "@/lib/supabase/server";
import { buildCertificatesPdf, certEventFrom, certFileName, type CertPerson } from "@/lib/certificates";
import { certResultTime } from "@/lib/certTexts";
import { originLabel, type ParticipantRow } from "@/lib/participants";
import type { EventRow } from "@/lib/validations/events";
import { requireResults } from "../../data";

/** Unduh sertifikat (PDF): ?pid=<peserta> satu orang, tanpa parameter = semua yang berhak (maks 300). */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requireResults(eventId);
  const supabase = await createServerSupabase();
  const { data: e } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (!e) return new Response("Event tidak ditemukan", { status: 404 });
  const evt = e as EventRow;
  if (!evt.results_published_at) return new Response("Hasil belum diterbitkan", { status: 409 });
  const pid = new URL(request.url).searchParams.get("pid");
  let q = supabase.from("event_participants").select("*, klub:klub_id(name)").eq("event_id", eventId).not("cert_code", "is", null).order("class").order("rank").order("name").limit(300);
  if (pid) q = q.eq("id", pid);
  const { data, error } = await q;
  if (error) return new Response(error.message, { status: 500 });
  const people: CertPerson[] = ((data ?? []) as (ParticipantRow & { rank: number | null; result_status: string | null; result_time: string | null; cert_code: string })[]).map((p) => ({
    code: p.cert_code, name: p.name, class: p.class, rank: (p.result_status ?? "ok") === "ok" ? p.rank : null, time: certResultTime(p.result_status, p.result_time),
    origin: originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name }),
  }));
  if (!people.length) return new Response("Belum ada sertifikat untuk peserta ini", { status: 404 });
  const { ev, signers, stamp } = await certEventFrom(evt);
  const pdf = await buildCertificatesPdf(ev, people, signers, stamp);
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${certFileName(evt.title, pid ? people[0].name : "semua")}"`, "Cache-Control": "no-store" },
  });
}
