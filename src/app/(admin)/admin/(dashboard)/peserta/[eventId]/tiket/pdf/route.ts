import { buildTicketsPdf, needsTicket, ticketFileName } from "@/lib/tickets";
import { fetchPesertaEvent, requirePeserta } from "../../../data";
import { fetchTicketGroups, ticketEvent, ticketPerson } from "../../../tickets";

/**
 * Unduh tiket PDF (per klub/semua: hanya peserta tanpa kartu FIDI; ?pid= selalu dicetak): /admin/peserta/<id>/tiket/pdf?g=<klubId|umum|semua>  atau  ?pid=<pesertaId>
 * Cakupan mengikuti RLS (cabang: klub di wilayahnya).
 */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return new Response("Event tidak ditemukan", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const g = sp.get("g") ?? "semua", pid = sp.get("pid");
  const { groups, error } = await fetchTicketGroups(eventId);
  if (error) return new Response(error, { status: 500 });

  let people = groups.flatMap((x) => x.people), who = "semua";
  if (pid) { people = people.filter((p) => p.id === pid); who = people[0]?.name ?? "peserta"; }
  else if (g !== "semua") { const grp = groups.find((x) => x.key === g); people = grp?.people ?? []; who = grp?.name ?? "klub"; }
  let persons = people.map((p) => ticketPerson(p, evt));
  if (!pid) persons = persons.filter(needsTicket);
  if (!persons.length) return new Response(people.length ? "Semua peserta ini memakai kartu FIDI untuk registrasi ulang; tidak ada tiket untuk dicetak." : "Tidak ada peserta untuk dicetak", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  const bytes = await buildTicketsPdf(ticketEvent(evt), persons, who);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${pid ? "inline" : "attachment"}; filename="${ticketFileName(evt.title, who)}"`,
      "Cache-Control": "no-store",
    },
  });
}
