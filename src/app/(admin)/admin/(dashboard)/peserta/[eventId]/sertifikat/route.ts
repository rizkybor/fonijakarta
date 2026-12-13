import { createServerSupabase } from "@/lib/supabase/server";
import { buildCertificatesPdf, certEventFrom, certFileName, logCertDownload, personFromRegistry, type CertRegistryRow } from "@/lib/certificates";
import type { EventRow } from "@/lib/validations/events";
import { requireResults } from "../../data";

/**
 * Unduh sertifikat (PDF): ?pid=<peserta> satu orang, tanpa parameter = semua yang berhak (maks 300).
 * Isi diambil dari register sertifikat (migrasi 8100) = isi saat hasil diterbitkan, sama dengan halaman verifikasi.
 */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requireResults(eventId);
  const supabase = await createServerSupabase();
  const { data: e } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (!e) return new Response("Event tidak ditemukan", { status: 404 });
  const evt = e as EventRow;
  if (!evt.results_published_at) return new Response("Hasil belum diterbitkan", { status: 409 });
  const pid = new URL(request.url).searchParams.get("pid");
  let q = supabase.from("certificate_registry").select("*").eq("event_id", eventId).eq("status", "valid")
    .order("class").order("rank").order("name").limit(300);
  if (pid) q = q.eq("participant_id", pid);
  const { data, error } = await q;
  if (error) return new Response(/certificate_registry/.test(error.message) ? "Register sertifikat belum aktif: jalankan migrasi 8100." : error.message, { status: 500 });
  const reg = (data ?? []) as CertRegistryRow[];
  if (!reg.length) return new Response("Belum ada sertifikat untuk peserta ini", { status: 404 });
  const { ev, signers, stamp } = await certEventFrom(evt);
  const pdf = await buildCertificatesPdf(ev, reg.map(personFromRegistry), signers, stamp);
  await logCertDownload(supabase, eventId, reg.map((r) => r.code), "pengelola");
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${certFileName(evt.title, pid ? reg[0].name : "semua")}"`, "Cache-Control": "no-store" },
  });
}
