import "server-only";

import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems, pointsBySystem, type AthletePointRow, type PointSystem } from "@/lib/points";
import { likePattern } from "@/lib/paging";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { checkClass } from "@/lib/athleteClass";
import { fetchLegalKlubIds, legalIdFilter } from "@/lib/klubLegalServer";

/**
 * Ekspor Klub & atlet (Excel / PDF A4). Hanya data yang memang boleh dilihat pengelola:
 * profil & kontak publik klub, nama pengurus (tanpa nomor WhatsApp), atlet (tanpa data diri; hanya usia
 * yang dihitung dari tanggal lahir, dibaca lewat RLS athlete_profiles).
 * Cakupan mengikuti RLS + scope wilayah (Pengurus Cabang hanya wilayahnya).
 */
export type ExportFilters = { q?: string; region?: string; registered?: string; account?: string; legal?: string; klub?: string };

type Club = {
  id: string; name: string; region: string; registered: boolean; founded_at: string | null; address: string | null; phone: string | null; email: string | null;
  instagram: string | null; website: string | null; officer_period_start: number | null; officer_period_end: number | null;
  chair_name: string | null; secretary_name: string | null; treasurer_name: string | null;
};
type Athlete = { id: string; klub_id: string; name: string; gender: string; class: string; status: string | null; iof_id: string | null; member_no: string | null; athlete_points?: AthletePointRow[]; birth_date?: string | null };
/** legal: jumlah dokumen legalitas per klub; null bila tabel legalitas belum ada (migrasi 6400). */
export type ExportData = { clubs: Club[]; athletes: Athlete[]; systems: PointSystem[]; accounts: Map<string, string>; legal: Map<string, number> | null; scopeLabel: string; generatedAt: Date };

const CLUB_COLS_FULL = "id, name, region, registered, founded_at, address, phone, email, instagram, website, officer_period_start, officer_period_end, chair_name, secretary_name, treasurer_name";
const CLUB_COLS_BASIC = "id, name, region, registered";

export async function fetchExportData(filters: ExportFilters, scope: string | null): Promise<ExportData> {
  const supabase = await createServerSupabase();
  const [systems, { data: accData }] = await Promise.all([fetchActivePointSystems(supabase), supabase.rpc("klub_account_list")]);
  const accounts = new Map(((accData ?? []) as { klub_id: string; email: string }[]).map((a) => [a.klub_id, a.email]));

  const legalIds = filters.legal === "1" || filters.legal === "0" ? await fetchLegalKlubIds(supabase) : null;
  const buildClubQuery = (cols: string) => {
    let q = supabase.from("klub").select(cols).order("region").order("name");
    if (filters.klub) q = q.eq("id", filters.klub);
    const region = scope ?? filters.region;
    if (region) q = q.eq("region", region);
    if (filters.q) q = q.ilike("name", likePattern(filters.q));
    if (filters.registered === "1") q = q.eq("registered", true);
    if (filters.registered === "0") q = q.eq("registered", false);
    if (filters.account === "1" || filters.account === "0") {
      const ids = Array.from(accounts.keys());
      if (filters.account === "1") q = ids.length ? q.in("id", ids) : q.eq("id", "00000000-0000-0000-0000-000000000000");
      else if (ids.length) q = q.not("id", "in", `(${ids.join(",")})`);
    }
    const lf = legalIdFilter(filters.legal, legalIds);
    if (lf?.include) q = q.in("id", lf.ids);
    else if (lf?.ids.length) q = q.not("id", "in", `(${lf.ids.join(",")})`);
    return q;
  };
  let { data: clubData, error } = await buildClubQuery(CLUB_COLS_FULL);
  if (error) ({ data: clubData, error } = await buildClubQuery(CLUB_COLS_BASIC)); // kolom profil belum ada (migrasi lama)
  if (error) throw new Error(error.message);
  const clubs = (clubData ?? []) as unknown as Club[];

  let athletes: Athlete[] = [];
  if (clubs.length) {
    const ids = clubs.map((c) => c.id);
    const tries = ["id, klub_id, name, gender, class, status, iof_id, member_no, athlete_points(system_id, points)", "id, klub_id, name, gender, class, status, member_no", "id, klub_id, name, gender, class"];
    for (const cols of tries) {
      const { data, error: aerr } = await supabase.from("athletes").select(cols).in("klub_id", ids).order("name");
      if (!aerr) { athletes = (data ?? []) as unknown as Athlete[]; break; }
    }
  }
  // Usia: tanggal lahir dari athlete_profiles (RLS: hanya pengurus berwenang); tidak ikut diekspor, hanya usianya.
  if (athletes.length) {
    const ids = athletes.map((a) => a.id);
    for (let i = 0; i < ids.length; i += 500) {
      const { data: pd } = await supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", ids.slice(i, i + 500));
      const birth = new Map((pd ?? []).map((r) => [r.athlete_id as string, r.birth_date as string | null]));
      for (const a of athletes) if (birth.has(a.id)) a.birth_date = birth.get(a.id) ?? null;
    }
  }

  let legal: Map<string, number> | null = null;
  if (clubs.length) {
    const { data: ld, error: lerr } = await supabase.from("klub_legal_docs").select("klub_id").in("klub_id", clubs.map((c) => c.id));
    if (!lerr) { legal = new Map(); for (const r of ld ?? []) legal.set(r.klub_id as string, (legal.get(r.klub_id as string) ?? 0) + 1); }
  }
  const scopeLabel = filters.klub ? (clubs[0]?.name ?? "Klub") : (scope ?? filters.region ?? "Semua wilayah");
  return { clubs, athletes, systems, accounts, legal, scopeLabel, generatedAt: new Date() };
}

const wib = (d: Date) => `${d.toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`;
const period = (c: Club) => (c.officer_period_start || c.officer_period_end ? `${c.officer_period_start ?? "?"}–${c.officer_period_end ?? "?"}` : "");
const genderLabel = (g: string) => (g === "L" ? "L" : g === "P" ? "P" : g);
const statusLabel = (s: string | null) => (s === "inactive" ? "Nonaktif" : "Aktif");
/** Usia hari ini (WIB) + catatan kelas bila tidak sesuai / segera naik kelas. */
const ageInfo = (a: Athlete) => {
  const c = checkClass(a.class, a.birth_date ?? null);
  if (!c) return { age: null as number | null, note: "" };
  return { age: c.age, note: c.status === "invalid" ? `Ganti ke ${c.suggested}` : c.status === "soon" ? `${c.days} hari lagi naik ke ${c.suggested}` : "" };
};
/** "Sudah" / "Belum" (atau "–" bila fitur legalitas belum aktif). */
const legalLabel = (d: ExportData, id: string) => (d.legal ? ((d.legal.get(id) ?? 0) > 0 ? "Sudah" : "Belum") : "–");
const legalCount = (d: ExportData, id: string) => (d.legal ? d.legal.get(id) ?? 0 : null);
/** Ringkasan: "Legalitas: 3 sudah, 12 belum". */
const legalSummary = (d: ExportData) => {
  if (!d.legal) return "";
  const done = d.clubs.filter((c) => (d.legal!.get(c.id) ?? 0) > 0).length;
  return `legalitas ${done} sudah, ${d.clubs.length - done} belum`;
};

export function filterSummary(f: ExportFilters, scope: string | null): string {
  const parts = [scope ?? f.region ?? "Semua wilayah"];
  if (f.registered === "1") parts.push("terdaftar resmi"); else if (f.registered === "0") parts.push("belum terdaftar");
  if (f.account === "1") parts.push("sudah punya akun klub"); else if (f.account === "0") parts.push("belum punya akun klub");
  if (f.legal === "1") parts.push("legalitas sudah"); else if (f.legal === "0") parts.push("legalitas belum");
  if (f.q) parts.push(`pencarian "${f.q}"`);
  return parts.join(" · ");
}

/* ---------------- Excel ---------------- */
export function buildKlubXlsx(d: ExportData): Uint8Array {
  const byClub = new Map<string, Athlete[]>();
  for (const a of d.athletes) (byClub.get(a.klub_id) ?? byClub.set(a.klub_id, []).get(a.klub_id)!).push(a);
  const clubName = new Map(d.clubs.map((c) => [c.id, c]));
  const clubRows: XlsxCell[][] = d.clubs.map((c, i) => {
    const list = byClub.get(c.id) ?? [];
    return [i + 1, c.name, c.region, c.registered ? "Terdaftar resmi" : "Belum terdaftar", legalLabel(d, c.id), legalCount(d, c.id), list.length, list.filter((a) => a.gender === "L").length, list.filter((a) => a.gender === "P").length,
      c.chair_name ?? "", c.secretary_name ?? "", c.treasurer_name ?? "", period(c), c.phone ?? "", c.email ?? "", c.instagram ?? "", c.website ?? "", c.address ?? "", c.founded_at ?? "", d.accounts.get(c.id) ?? ""];
  });
  const athleteRows: XlsxCell[][] = d.athletes
    .map((a) => ({ a, c: clubName.get(a.klub_id) }))
    .sort((x, y) => (x.c?.region ?? "").localeCompare(y.c?.region ?? "") || (x.c?.name ?? "").localeCompare(y.c?.name ?? "") || x.a.name.localeCompare(y.a.name))
    .map(({ a, c }, i) => {
      const pts = pointsBySystem(a.athlete_points);
      const ai = ageInfo(a);
      return [i + 1, a.name, c?.name ?? "", c?.region ?? "", genderLabel(a.gender), a.class, ai.age, ai.note, a.iof_id ?? "", a.member_no ?? "", statusLabel(a.status), ...d.systems.map((s) => pts[s.id] ?? null)];
    });
  return buildXlsx([
    { name: "Klub", columns: [
      { header: "No", width: 5 }, { header: "Nama klub", width: 28 }, { header: "Wilayah", width: 16 }, { header: "Status", width: 15 }, { header: "Legalitas", width: 10 }, { header: "Dokumen legalitas", width: 10 }, { header: "Jumlah atlet", width: 11 },
      { header: "Putra", width: 7 }, { header: "Putri", width: 7 }, { header: "Ketua", width: 20 }, { header: "Sekretaris", width: 20 }, { header: "Bendahara", width: 20 },
      { header: "Periode", width: 11 }, { header: "Telepon klub", width: 16 }, { header: "Email klub", width: 26 }, { header: "Instagram", width: 18 }, { header: "Situs web", width: 24 },
      { header: "Sekretariat", width: 32 }, { header: "Tanggal berdiri", width: 14 }, { header: "Akun Pengurus Klub", width: 28 },
    ], rows: clubRows },
    { name: "Atlet", columns: [
      { header: "No", width: 5 }, { header: "Nama atlet", width: 28 }, { header: "Klub", width: 24 }, { header: "Wilayah", width: 16 }, { header: "L/P", width: 5 },
      { header: "Kelas", width: 8 }, { header: "Usia", width: 6 }, { header: "Catatan kelas", width: 22 }, { header: "IOF ID", width: 10 }, { header: "No. anggota FIDI", width: 20 }, { header: "Status", width: 10 },
      ...d.systems.map((s) => ({ header: `Poin ${s.code.toUpperCase()}`, width: 10 })),
    ], rows: athleteRows },
  ]);
}

/* ---------------- PDF A4 ---------------- */
const A4: [number, number] = [595.28, 841.89];
const M = { top: 48, bottom: 52, left: 40, right: 40 };
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255), ORANGE = rgb(250 / 255, 174 / 255, 71 / 255), INK = rgb(0.12, 0.16, 0.23), MUTED = rgb(0.39, 0.45, 0.55), LINE = rgb(0.89, 0.91, 0.94), ZEBRA = rgb(0.973, 0.98, 0.988);
/** Font standar PDF hanya WinAnsi: buang tanda diakritik & ganti karakter di luar Latin-1. */
const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "") // baris baru -> spasi; buang karakter kontrol
  .replace(/[^ -ÿ–—‘’“”•…€]/g, "?").replace(/ {2,}/g, " ").trim();

export async function buildKlubPdf(d: ExportData, filterText: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Data Klub & Atlet - ${d.scopeLabel}`); pdf.setAuthor("SISDAT FONI DKI Jakarta"); pdf.setCreator("SISDAT FONI DKI Jakarta");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    const buf = await sharp(await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"))).extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(460).png().toBuffer();
    logo = await pdf.embedPng(buf);
  } catch { /* tanpa logo */ }

  const W = A4[0] - M.left - M.right;
  let page: PDFPage = pdf.addPage(A4);
  let y = A4[1] - M.top;
  const newPage = () => { page = pdf.addPage(A4); y = A4[1] - M.top; };
  const ensure = (h: number) => { if (y - h < M.bottom) { newPage(); return true; } return false; };
  const fit = (s: string, f: PDFFont, size: number, w: number) => {
    let t = safe(s ?? "");
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}…`, size) > w) t = t.slice(0, -1);
    return `${t}…`;
  };
  const text = (s: string, x: number, yy: number, size = 9, f: PDFFont = font, color = INK) => page.drawText(safe(s), { x, y: yy, size, font: f, color });

  type Col = { header: string; width: number; align?: "left" | "right" | "center" };
  /** Tabel dengan judul kolom berulang di setiap halaman. */
  const table = (cols: Col[], rows: string[][], size = 8.5) => {
    const rowH = size + 8;
    const header = () => {
      page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: NAVY });
      let x = M.left;
      for (const c of cols) { const t = fit(c.header, bold, size, c.width - 8); const tw = bold.widthOfTextAtSize(t, size); page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font: bold, color: rgb(1, 1, 1) }); x += c.width; }
      y -= rowH;
    };
    ensure(rowH * 2); header();
    rows.forEach((r, ri) => {
      if (ensure(rowH)) header();
      if (ri % 2 === 1) page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: ZEBRA });
      let x = M.left;
      cols.forEach((c, ci) => { const t = fit(r[ci] ?? "", font, size, c.width - 8); const tw = font.widthOfTextAtSize(t, size); page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font, color: INK }); x += c.width; });
      page.drawLine({ start: { x: M.left, y: y - rowH }, end: { x: M.left + W, y: y - rowH }, thickness: 0.4, color: LINE });
      y -= rowH;
    });
  };

  // Kepala dokumen
  if (logo) { const h = 34, w = (logo.width / logo.height) * h; page.drawImage(logo, { x: M.left, y: y - h, width: w, height: h }); }
  text("DATA KLUB & ATLET", M.left + 110, y - 14, 15, bold, NAVY);
  text(`FONI Pengurus Provinsi DKI Jakarta · ${d.scopeLabel}`, M.left + 110, y - 29, 9.5, font, MUTED);
  y -= 44;
  page.drawRectangle({ x: M.left, y, width: 46, height: 3, color: ORANGE });
  page.drawLine({ start: { x: M.left + 46, y: y + 1.5 }, end: { x: M.left + W, y: y + 1.5 }, thickness: 0.6, color: LINE });
  y -= 16;
  const totalL = d.athletes.filter((a) => a.gender === "L").length, totalP = d.athletes.filter((a) => a.gender === "P").length;
  text(`Filter: ${filterText}`, M.left, y, 8.5, font, MUTED); y -= 12;
  text(`Dicetak: ${wib(d.generatedAt)} · ${d.clubs.length} klub${d.legal ? ` (${legalSummary(d)})` : ""} · ${d.athletes.length} atlet (putra ${totalL}, putri ${totalP})`, M.left, y, 8.5, font, MUTED); y -= 20;

  const byClub = new Map<string, Athlete[]>();
  for (const a of d.athletes) (byClub.get(a.klub_id) ?? byClub.set(a.klub_id, []).get(a.klub_id)!).push(a);

  // Ringkasan klub (dilewati bila ekspor satu klub)
  if (d.clubs.length > 1) {
    text("Ringkasan klub", M.left, y, 11.5, bold, NAVY); y -= 10;
    table([
      { header: "No", width: 26, align: "right" }, { header: "Klub", width: 150 }, { header: "Wilayah", width: 88 }, { header: "Status", width: 90 }, { header: "Legalitas", width: 62, align: "center" },
      { header: "Atlet", width: 35, align: "right" }, { header: "L", width: 32, align: "right" }, { header: "P", width: W - 26 - 150 - 88 - 90 - 62 - 35 - 32, align: "right" },
    ], d.clubs.map((c, i) => { const l = byClub.get(c.id) ?? []; const n = legalCount(d, c.id); return [String(i + 1), c.name, c.region, c.registered ? "Terdaftar resmi" : "Belum terdaftar", n === null ? "–" : n > 0 ? `Sudah (${n})` : "Belum", String(l.length), String(l.filter((a) => a.gender === "L").length), String(l.filter((a) => a.gender === "P").length)]; }));
    y -= 18;
  }

  // Bagian per klub
  const sysCols: Col[] = d.systems.map((s) => ({ header: s.code.toUpperCase(), width: 40, align: "right" as const }));
  const fixed = 24 + 26 + 36 + 30 + 48 + 92 + 44 + sysCols.reduce((n, c) => n + c.width, 0);
  const nameW = Math.max(110, W - fixed);
  d.clubs.forEach((c, idx) => {
    const list = byClub.get(c.id) ?? [];
    const infoLines = [
      `${c.region} · ${c.registered ? "Terdaftar resmi" : "Belum terdaftar"}${d.legal ? ` · Legalitas: ${(d.legal.get(c.id) ?? 0) > 0 ? `sudah (${d.legal.get(c.id)} dokumen)` : "belum"}` : ""} · ${list.length} atlet (putra ${list.filter((a) => a.gender === "L").length}, putri ${list.filter((a) => a.gender === "P").length})`,
      [c.chair_name && `Ketua: ${c.chair_name}`, c.secretary_name && `Sekretaris: ${c.secretary_name}`, c.treasurer_name && `Bendahara: ${c.treasurer_name}`, period(c) && `Periode ${period(c)}`].filter(Boolean).join(" · "),
      [c.phone && `Telp ${c.phone}`, c.email, c.instagram && `IG ${c.instagram}`, c.website].filter(Boolean).join(" · "),
      c.address ? `Sekretariat: ${c.address}` : "",
    ].filter(Boolean);
    ensure(22 + infoLines.length * 11 + 40);
    if (idx > 0 || d.clubs.length > 1) { page.drawLine({ start: { x: M.left, y: y + 6 }, end: { x: M.left + W, y: y + 6 }, thickness: 0.4, color: LINE }); }
    page.drawRectangle({ x: M.left, y: y - 12, width: 3, height: 14, color: ORANGE });
    text(fit(c.name, bold, 12.5, W - 10), M.left + 9, y - 10, 12.5, bold, NAVY); y -= 24;
    for (const l of infoLines) { text(fit(l, font, 8.5, W), M.left, y, 8.5, font, MUTED); y -= 11; }
    y -= 4;
    if (!list.length) { text("Belum ada atlet terdaftar.", M.left, y, 8.5, font, MUTED); y -= 22; return; }
    table([
      { header: "No", width: 24, align: "right" }, { header: "Nama atlet", width: nameW }, { header: "L/P", width: 26, align: "center" }, { header: "Kelas", width: 36, align: "center" }, { header: "Usia", width: 30, align: "center" },
      { header: "IOF ID", width: 48 }, { header: "No. FIDI", width: 92 }, { header: "Status", width: 44 }, ...sysCols,
    ], list.map((a, i) => { const pts = pointsBySystem(a.athlete_points); const ai = ageInfo(a); return [String(i + 1), ai.note ? `${a.name} (${ai.note})` : a.name, genderLabel(a.gender), a.class, ai.age === null ? "–" : String(ai.age), a.iof_id ?? "", a.member_no ?? "", statusLabel(a.status), ...d.systems.map((s) => (pts[s.id] ? String(pts[s.id]) : "–"))]; }));
    y -= 20;
  });
  if (!d.clubs.length) text("Tidak ada klub sesuai filter.", M.left, y, 10, font, MUTED);

  // Kaki halaman
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M.left, y: 34 }, end: { x: A4[0] - M.right, y: 34 }, thickness: 0.5, color: LINE });
    p.drawText(safe(`SISDAT FONI DKI Jakarta · Data Klub & Atlet · ${d.scopeLabel} · dokumen internal`), { x: M.left, y: 22, size: 7.5, font, color: MUTED });
    const lbl = `Halaman ${i + 1} dari ${pages.length}`;
    p.drawText(lbl, { x: A4[0] - M.right - font.widthOfTextAtSize(lbl, 7.5), y: 22, size: 7.5, font, color: MUTED });
  });
  return pdf.save();
}
