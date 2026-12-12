import { fmtDate } from "@/lib/datetime";
import { buildXlsx } from "@/lib/xlsx";
import { buildStartList, newSeed, parseStartListConfig, startListSheets } from "@/lib/startList";
import { buildStartListPdf } from "@/lib/startListPdf";
import { fetchParticipants, fetchPesertaEvent, requirePeserta } from "../../../data";

/**
 * Unduh start list berwaktu (hanya peserta Hadir):
 * /admin/peserta/<id>/start-list/unduh?format=pdf|xlsx&mulai=07:30&jeda=60&lepas=3&urutan=M18,W18,…&dalam=bib&lintasan=
 */
export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return new Response("Event tidak ditemukan", { status: 404 });
  const { rows: all, error } = await fetchParticipants(eventId);
  if (error) return new Response(error, { status: 500 });
  const sp = new URL(request.url).searchParams;
  const classes = [...new Set([...(evt.classes ?? []), ...all.map((p) => p.class).filter(Boolean) as string[]])];
  const config = parseStartListConfig(sp, classes);
  if (config.within === "acak" && !config.seed) config.seed = newSeed();
  const list = buildStartList(all, config);
  if (!list.rows.length) {
    return new Response("Belum ada peserta yang Hadir. Start list bisa diunduh setelah registrasi ulang.", { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const dateLabel = evt.starts_at ? fmtDate(evt.starts_at, "long", "") : (evt.date ?? "");
  const slug = evt.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 50) || "event";
  const base = `starting_list_${slug}_lepas${config.lepas}_${config.start.replace(":", "")}`;

  if (sp.get("format") === "xlsx") {
    const bytes = buildXlsx(startListSheets({ title: evt.title, dateLabel, config, list }));
    return new Response(Buffer.from(bytes), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"`, "Cache-Control": "no-store" },
    });
  }
  const bytes = await buildStartListPdf({ title: evt.title, dateLabel, config, rows: list.rows });
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${base}.pdf"`, "Cache-Control": "no-store" },
  });
}
