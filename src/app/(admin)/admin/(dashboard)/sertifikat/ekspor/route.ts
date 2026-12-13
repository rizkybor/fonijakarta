import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { certResultTime } from "@/lib/certTexts";
import { fmtDate, fmtDateTime } from "@/lib/datetime";
import { certFiltersFrom, certRowLabel, fetchCertList, fetchDownloadStats, requireCertRegistry } from "../data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX = 10000;

/** Unduh Daftar sertifikat (Excel) dengan filter yang sama dengan halaman (q, event, status, kind). */
export async function GET(request: Request) {
  await requireCertRegistry();
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const f = certFiltersFrom(sp);
  const all: Awaited<ReturnType<typeof fetchCertList>>["rows"] = [];
  for (let from = 0; from < MAX; from += 1000) {
    const { rows, error } = await fetchCertList(f, from, Math.min(from + 999, MAX - 1));
    if (error) return new Response(error, { status: 500 });
    all.push(...rows);
    if (rows.length < 1000) break;
  }
  const stats = new Map<string, { n: number; last: string }>();
  for (let i = 0; i < all.length; i += 300) for (const [k, v] of await fetchDownloadStats(all.slice(i, i + 300).map((r) => r.code))) stats.set(k, v);

  const rows: XlsxCell[][] = all.map((r, i) => {
    const dl = stats.get(r.code);
    return [
      i + 1, r.code, r.name, r.origin ?? "", r.kind === "winner" ? "Juara" : "Peserta", certRowLabel(r), r.class ?? "", r.rank ?? null, certResultTime(null, r.result_time) ?? "",
      r.event_title, r.event_date ?? "", r.event_location ?? "", fmtDateTime(r.issued_at), r.issued_by_email ?? "data awal",
      r.status === "valid" ? "Sah" : "Dicabut", r.revoked_at ? fmtDate(r.revoked_at) : "", r.revoked_reason ?? "", r.replaced_by ?? "",
      dl?.n ?? 0, dl ? fmtDateTime(dl.last) : "",
    ];
  });
  const bytes = buildXlsx([{
    name: "Sertifikat",
    columns: [
      { header: "No", width: 5 }, { header: "Kode", width: 13 }, { header: "Nama", width: 28 }, { header: "Asal", width: 24 }, { header: "Jenis", width: 9 },
      { header: "Sebutan", width: 22 }, { header: "Kelas", width: 7 }, { header: "Peringkat", width: 9 }, { header: "Waktu", width: 9 },
      { header: "Event", width: 34 }, { header: "Tanggal event", width: 16 }, { header: "Lokasi", width: 24 }, { header: "Diterbitkan", width: 17 }, { header: "Oleh", width: 24 },
      { header: "Status", width: 9 }, { header: "Dicabut", width: 13 }, { header: "Alasan", width: 30 }, { header: "Pengganti", width: 13 },
      { header: "Diunduh (kali)", width: 10 }, { header: "Unduhan terakhir", width: 17 },
    ],
    rows,
  }]);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="daftar-sertifikat-${day}.xlsx"`, "Cache-Control": "no-store" } });
}
