import { fmtDate } from "@/lib/datetime";
import { originLabel } from "@/lib/participants";
import { buildPickupPdf, type PickupKind } from "@/lib/pickupPdf";
import { fetchParticipants, fetchPesertaEvent, requirePeserta } from "../../data";

/** PDF daftar pengambilan racepack / konsumsi: /admin/peserta/<id>/pengambilan?jenis=racepack|konsumsi (hanya peserta Hadir). */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return new Response("Event tidak ditemukan", { status: 404 });
  const jenis = new URL(request.url).searchParams.get("jenis");
  const kind: PickupKind = jenis === "konsumsi" ? "konsumsi" : "racepack";
  if (!evt.pickup[kind]) return new Response(`Daftar pengambilan ${kind} tidak diaktifkan untuk event ini. Aktifkan di form event.`, { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const { rows: all, error } = await fetchParticipants(eventId);
  if (error) return new Response(error, { status: 500 });
  const club = (p: (typeof all)[number]) => p.klub?.name ?? originLabel({ klub_name: null, origin_type: p.origin_type, origin_name: p.origin_name });
  const rows = all.filter((p) => p.status === "checked_in")
    .map((p) => ({ bib: p.bib ?? "–", name: p.name, class: p.class ?? "–", club: club(p) }))
    // Per klub/asal lalu nama: penyerahan biasanya diambil per rombongan klub.
    .sort((a, b) => a.club.localeCompare(b.club, "id") || a.name.localeCompare(b.name, "id"));
  if (!rows.length) {
    return new Response("Belum ada peserta yang Hadir. Daftar pengambilan bisa dicetak setelah registrasi ulang.", { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const bytes = await buildPickupPdf({ kind, title: evt.title, dateLabel: evt.starts_at ? fmtDate(evt.starts_at, "long", "") : (evt.date ?? ""), rows });
  const slug = evt.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 50) || "event";
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="pengambilan_${kind}_${slug}.pdf"`, "Cache-Control": "no-store" },
  });
}
