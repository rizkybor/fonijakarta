import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { amountDue, memberNote, normName, originLabel, ORIGIN_TYPES, PARTICIPANT_STATUSES, type ParticipantRow } from "@/lib/participants";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/validations/events";
import { fetchParticipants, fetchPesertaEvent, requirePeserta } from "../../data";

/**
 * Unduh peserta event (Excel): /admin/peserta/<id>/ekspor?q=&klub=&class=&status=&note=
 * Filter sama dengan halaman daftar peserta; cakupan mengikuti RLS (cabang: klub di wilayahnya).
 */
const noteOf = (p: ParticipantRow) => memberNote({ klub_id: p.klub_id, has_athlete: Boolean(p.athlete_id), has_fidi: Boolean(p.athlete?.member_no) });
const asalKey = (p: ParticipantRow) => p.klub_id ?? `asal:${p.origin_type}:${normName(p.origin_name ?? "")}`;
const asalName = (p: ParticipantRow) => originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name });
const classOrder = (c: string | null) => { const i = (ATHLETE_CLASSES as readonly string[]).indexOf(c ?? ""); return i < 0 ? 999 : i; };
const jam = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "");

export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return new Response("Event tidak ditemukan", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const pick = (k: string) => sp.get(k)?.trim() || undefined;
  const f = { q: pick("q")?.slice(0, 80), klub: pick("klub"), class: pick("class"), status: pick("status"), note: pick("note"), pay: pick("pay") };
  const paid = evt.is_paid;
  const payOf = (p: ParticipantRow) => p.payment_status ?? "unpaid";

  const { rows: all, error } = await fetchParticipants(eventId);
  if (error) return new Response(error, { status: 500 });
  const needle = normName(f.q ?? "");
  const rows = all
    .filter((p) =>
      (!needle || normName(`${p.name} ${p.bib ?? ""} ${asalName(p)} ${p.ticket_code}`).includes(needle))
      && (!f.klub || asalKey(p) === f.klub)
      && (!f.class || (p.class ?? "–") === f.class)
      && (!f.status || p.status === f.status)
      && (!f.note || (f.note === "umum" ? !p.klub_id : noteOf(p)?.key === f.note))
      && (!f.pay || !paid || payOf(p) === f.pay))
    .sort((a, b) => asalName(a).localeCompare(asalName(b), "id") || a.name.localeCompare(b.name, "id"));
  const active = rows.filter((p) => p.status !== "cancelled");

  const daftar: XlsxCell[][] = rows.map((p, i) => [
    i + 1, p.name, p.gender, p.birth_year, p.class, p.bib, p.klub?.name ?? "", p.klub?.region ?? "",
    p.klub_id ? (p.origin_name ?? "") : `${ORIGIN_TYPES[p.origin_type]}${p.origin_name ? ` · ${p.origin_name}` : ""}`,
    (PARTICIPANT_STATUSES as Record<string, { label: string }>)[p.status]?.label ?? p.status, jam(p.checked_in_at),
    [noteOf(p)?.label, p.notes].filter(Boolean).join(" · "), p.phone, p.emergency_contact, p.ticket_code,
    ...(paid ? [amountDue(p, evt), PAYMENT_STATUSES[payOf(p)].label, p.paid_amount, p.payment_method ? PAYMENT_METHODS[p.payment_method] : "",
      p.paid_at ? new Date(p.paid_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "", p.payment_ref] : []),
  ]);

  const start = [...active].sort((a, b) => classOrder(a.class) - classOrder(b.class) || (a.class ?? "").localeCompare(b.class ?? "") || a.name.localeCompare(b.name, "id"));
  const startRows: XlsxCell[][] = start.map((p) => [p.class ?? "–", p.bib, p.name, asalName(p), p.status === "checked_in" ? "Hadir" : ""]);

  const byClass = new Map<string, { L: number; P: number; total: number; hadir: number }>();
  for (const p of active) {
    const k = p.class ?? "–"; const c = byClass.get(k) ?? { L: 0, P: 0, total: 0, hadir: 0 };
    c.total++; c[p.gender === "P" ? "P" : "L"]++; if (p.status === "checked_in") c.hadir++; byClass.set(k, c);
  }
  const kelas: XlsxCell[][] = [...byClass.entries()].sort((a, b) => classOrder(a[0]) - classOrder(b[0]) || a[0].localeCompare(b[0]))
    .map(([k, c]) => [k, c.total, c.hadir, c.total - c.hadir]);

  const byAsal = new Map<string, { name: string; region: string; total: number; hadir: number; unreg: number; nofidi: number; due: number; got: number; unpaid: number }>();
  for (const p of active) {
    const k = asalKey(p); const c = byAsal.get(k) ?? { name: asalName(p), region: p.klub?.region ?? "", total: 0, hadir: 0, unreg: 0, nofidi: 0, due: 0, got: 0, unpaid: 0 };
    if (paid && payOf(p) !== "waived") c.due += amountDue(p, evt);
    if (paid && payOf(p) === "paid") c.got += p.paid_amount ?? 0;
    if (paid && payOf(p) === "unpaid") c.unpaid++;
    c.total++; if (p.status === "checked_in") c.hadir++;
    const n = noteOf(p)?.key; if (n === "unregistered") c.unreg++; if (n === "nofidi") c.nofidi++;
    byAsal.set(k, c);
  }
  const klub: XlsxCell[][] = [...byAsal.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "id"))
    .map((c) => [c.name, c.region, c.total, c.hadir, c.total - c.hadir, c.unreg, c.nofidi, ...(paid ? [c.due, c.got, Math.max(c.due - c.got, 0), c.unpaid] : [])]);

  const bytes = buildXlsx([
    {
      name: "Daftar peserta",
      columns: [
        { header: "No", width: 5 }, { header: "Nama", width: 28 }, { header: "JK", width: 5 }, { header: "Tahun lahir", width: 11 },
        { header: "Kelas", width: 8 }, { header: "No dada", width: 9 }, { header: "Klub", width: 26 }, { header: "Wilayah", width: 18 },
        { header: "Asal / sekolah", width: 24 }, { header: "Status", width: 12 }, { header: "Jam hadir", width: 10 },
        { header: "Keterangan", width: 32 }, { header: "WA", width: 16 }, { header: "Kontak darurat", width: 24 }, { header: "Kode tiket", width: 12 },
        ...(paid ? [{ header: "Tagihan (Rp)", width: 13 }, { header: "Status bayar", width: 13 }, { header: "Dibayar (Rp)", width: 13 }, { header: "Metode", width: 10 }, { header: "Waktu bayar", width: 16 }, { header: "Ref. bayar", width: 22 }] : []),
      ],
      rows: daftar,
    },
    { name: "Start list", columns: [{ header: "Kelas", width: 8 }, { header: "No dada", width: 9 }, { header: "Nama", width: 28 }, { header: "Klub / asal", width: 28 }, { header: "Hadir", width: 8 }], rows: startRows },
    { name: "Rekap kelas", columns: [{ header: "Kelas", width: 8 }, { header: "Terdaftar", width: 10 }, { header: "Hadir", width: 8 }, { header: "Belum hadir", width: 12 }], rows: kelas },
    {
      name: "Rekap klub",
      columns: [{ header: "Klub / asal", width: 30 }, { header: "Wilayah", width: 18 }, { header: "Terdaftar", width: 10 }, { header: "Hadir", width: 8 }, { header: "Belum hadir", width: 12 }, { header: "Belum terdaftar atlet", width: 20 }, { header: "Belum punya FIDI", width: 16 },
        ...(paid ? [{ header: "Tagihan (Rp)", width: 14 }, { header: "Diterima (Rp)", width: 14 }, { header: "Sisa (Rp)", width: 12 }, { header: "Belum bayar", width: 12 }] : [])],
      rows: klub,
    },
  ]);
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const slug = evt.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "event";
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="peserta-${slug}-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
