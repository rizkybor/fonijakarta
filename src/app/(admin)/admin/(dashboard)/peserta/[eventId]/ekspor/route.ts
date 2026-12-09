import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { amountDue, classForAge, memberNote, normName, originLabel, ORIGIN_TYPES, PARTICIPANT_STATUSES, type ParticipantRow } from "@/lib/participants";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/validations/events";
import { createServerSupabase } from "@/lib/supabase/server";
import { expectedClasses, fetchParticipants, fetchPesertaEvent, requirePeserta } from "../../data";

/**
 * Unduh peserta event (Excel): /admin/peserta/<id>/ekspor?q=&klub=&class=&status=&note=
 * format=startlist-csv | startlist-xlsx: start list gaya timing (Category, No, Start Time, Full Name, IOF ID, …).
 * Filter sama dengan halaman daftar peserta; cakupan mengikuti RLS (cabang: klub di wilayahnya).
 */
const DASH = "—";
const csvCell = (v: XlsxCell) => { const t = v == null ? "" : String(v); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const bibNum = (b: string | null) => { const n = Number(b); return b && Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER; };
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
  const exp = await expectedClasses(evt, all);
  const wrongOf = (p: ParticipantRow) => { const e = exp.get(p.id); return e?.expected && e.expected !== p.class ? e.expected : null; };
  const shiftedOf = (p: ParticipantRow) => { const a = classForAge(p.gender, exp.get(p.id)?.age); return !wrongOf(p) && a && p.class && a !== p.class ? a : null; };
  if (error) return new Response(error, { status: 500 });
  const needle = normName(f.q ?? "");
  const rows = all
    .filter((p) =>
      (!needle || normName(`${p.name} ${p.bib ?? ""} ${asalName(p)} ${p.ticket_code}`).includes(needle))
      && (!f.klub || asalKey(p) === f.klub)
      && (!f.class || (p.class ?? "–") === f.class)
      && (!f.status || p.status === f.status)
      && (!f.note || (f.note === "umum" ? !p.klub_id : f.note === "moved" ? Boolean(wrongOf(p)) : f.note === "shifted" ? Boolean(shiftedOf(p)) : noteOf(p)?.key === f.note))
      && (!f.pay || !paid || payOf(p) === f.pay))
    .sort((a, b) => asalName(a).localeCompare(asalName(b), "id") || a.name.localeCompare(b.name, "id"));
  const active = rows.filter((p) => p.status !== "cancelled");

  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const slug = evt.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "event";
  const format = sp.get("format");
  if (format === "startlist-csv" || format === "startlist-xlsx") {
    // IOF ID (publik) & nomor SPORTident (data diri, dibaca lewat RLS athlete_profiles).
    const supabase = await createServerSupabase();
    const ids = [...new Set(active.map((p) => p.athlete_id).filter(Boolean) as string[])];
    const iof = new Map<string, string>(), si = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 300) {
      const chunk = ids.slice(i, i + 300);
      const [{ data: as }, { data: ps }] = await Promise.all([
        supabase.from("athletes").select("id, iof_id").in("id", chunk),
        supabase.from("athlete_profiles").select("athlete_id, si_card").in("athlete_id", chunk),
      ]);
      for (const a of as ?? []) if (a.iof_id) iof.set(a.id as string, String(a.iof_id));
      for (const p of ps ?? []) if (p.si_card) si.set(p.athlete_id as string, String(p.si_card));
    }
    const ordered = [...active].sort((a, b) => classOrder(a.class) - classOrder(b.class) || (a.class ?? "").localeCompare(b.class ?? "")
      || bibNum(a.bib) - bibNum(b.bib) || a.name.localeCompare(b.name, "id"));
    const perClass = new Map<string, number>();
    const header = ["Category", "No", "Start Time (WIB)", "Full Name", "IOF ID", "Sprint WRS Points", "BIB", "Club", "Nationality", "Sportident Number", "Validation"];
    const list: XlsxCell[][] = ordered.map((p) => {
      const cat = p.class ?? DASH;
      const no = (perClass.get(cat) ?? 0) + 1; perClass.set(cat, no);
      const club = p.klub?.name ?? (p.origin_name || DASH);
      const note = noteOf(p);
      return [cat, no, "", p.name, (p.athlete_id && iof.get(p.athlete_id)) || DASH, DASH, p.bib || DASH, club, "Indonesia",
        (p.athlete_id && si.get(p.athlete_id)) || DASH, note ? note.label : p.klub_id ? "MATCH" : "Tanpa klub"];
    });
    const base = `startlist-${slug}-${stamp}`;
    if (format === "startlist-csv") {
      const csv = "\uFEFF" + [header, ...list].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
      return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.csv"`, "Cache-Control": "no-store" } });
    }
    const widths = [10, 5, 16, 30, 9, 17, 7, 30, 12, 17, 22];
    const bytes = buildXlsx([{ name: "Start list", columns: header.map((h, i) => ({ header: h, width: widths[i] })), rows: list }]);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"`, "Cache-Control": "no-store" } });
  }

  const daftar: XlsxCell[][] = rows.map((p, i) => [
    i + 1, p.name, p.gender, p.birth_year, p.class, p.bib, p.klub?.name ?? "", p.klub?.region ?? "",
    p.klub_id ? (p.origin_name ?? "") : `${ORIGIN_TYPES[p.origin_type]}${p.origin_name ? ` · ${p.origin_name}` : ""}`,
    (PARTICIPANT_STATUSES as Record<string, { label: string }>)[p.status]?.label ?? p.status, jam(p.checked_in_at),
    [noteOf(p)?.label, wrongOf(p) ? `Kelas perlu disesuaikan menjadi ${wrongOf(p)}` : shiftedOf(p) ? `Kelas dinaikkan (kelas usia ${shiftedOf(p)})` : null, p.notes].filter(Boolean).join(" · "), p.phone, p.emergency_contact, p.ticket_code,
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
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="peserta-${slug}-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
