import "server-only";

import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { checkClass } from "@/lib/athleteClass";
import { fmtDate } from "@/lib/datetime";
import type { PointSystem } from "@/lib/points";
import type { RecapRow } from "@/app/(admin)/admin/(dashboard)/atlet/data";

/**
 * Ekspor Rekap atlet (Excel / PDF A4 mendatar) sesuai filter & urutan yang aktif.
 * Data diri tidak diekspor; hanya usia yang dihitung dari tanggal lahir (dimasker RLS bila tidak berwenang).
 */
export type AtletExport = { rows: RecapRow[]; systems: PointSystem[]; filterText: string; scopeLabel: string; showKlub: boolean; showRegion: boolean; truncated: boolean; generatedAt: Date };

const ageInfo = (r: RecapRow) => {
  const c = checkClass(r.class, r.birth_date);
  if (!c) return { age: r.age ?? null, note: "" };
  return { age: c.age, note: c.status === "invalid" ? `Ganti ke ${c.suggested}` : c.status === "soon" ? `${c.days} hari lagi naik ke ${c.suggested}` : "" };
};
const genderLabel = (g: string) => (g === "L" ? "L" : g === "P" ? "P" : g);
const statusLabel = (s: string) => (s === "inactive" ? "Nonaktif" : "Aktif");
const wib = (d: Date) => `${d.toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`;

/* ---------------- Excel ---------------- */
export function buildAtletXlsx(d: AtletExport): Uint8Array {
  const rows: XlsxCell[][] = d.rows.map((r, i) => {
    const ai = ageInfo(r);
    return [
      i + 1, r.name, genderLabel(r.gender), r.class, ai.age, ai.note,
      ...(d.showKlub ? [r.klub_name] : []), ...(d.showRegion ? [r.region] : []),
      r.member_no ?? "", r.iof_id ?? "", statusLabel(r.status),
      ...d.systems.map((s) => r.points?.[s.id] ?? null), r.points_total ?? 0, r.delegation_count ?? 0, r.best_rank ?? null,
      r.joined_at ? fmtDate(r.joined_at) : "",
    ];
  });
  return buildXlsx([{
    name: "Rekap atlet",
    columns: [
      { header: "No", width: 5 }, { header: "Nama atlet", width: 30 }, { header: "L/P", width: 5 }, { header: "Kelas", width: 7 }, { header: "Usia", width: 6 }, { header: "Catatan kelas", width: 22 },
      ...(d.showKlub ? [{ header: "Klub", width: 26 }] : []), ...(d.showRegion ? [{ header: "Wilayah", width: 16 }] : []),
      { header: "No. anggota FiDi", width: 18 }, { header: "IOF ID", width: 10 }, { header: "Status", width: 10 },
      ...d.systems.map((s) => ({ header: `Poin ${s.code.toUpperCase()}`, width: 10 })), { header: "Total poin", width: 10 }, { header: "Delegasi", width: 9 }, { header: "Peringkat terbaik", width: 10 },
      { header: "Bergabung", width: 13 },
    ],
    rows,
  }]);
}

/* ---------------- PDF A4 mendatar ---------------- */
const PAGE: [number, number] = [841.89, 595.28];
const M = { top: 40, bottom: 46, left: 34, right: 34 };
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255), ORANGE = rgb(250 / 255, 174 / 255, 71 / 255), INK = rgb(0.12, 0.16, 0.23), MUTED = rgb(0.39, 0.45, 0.55), LINE = rgb(0.89, 0.91, 0.94), ZEBRA = rgb(0.973, 0.98, 0.988), RED = rgb(0.75, 0.15, 0.15);
const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
  .replace(/[^ -ÿ–—‘’“”•…€]/g, "?").replace(/ {2,}/g, " ").trim();

export async function buildAtletPdf(d: AtletExport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Rekap Atlet - ${d.scopeLabel}`); pdf.setAuthor("SISDAT FONI DKI Jakarta"); pdf.setCreator("SISDAT FONI DKI Jakarta");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    const buf = await sharp(await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"))).extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(460).png().toBuffer();
    logo = await pdf.embedPng(buf);
  } catch { /* tanpa logo */ }

  const W = PAGE[0] - M.left - M.right;
  let page: PDFPage = pdf.addPage(PAGE);
  let y = PAGE[1] - M.top;
  const fit = (s: string, f: PDFFont, size: number, w: number) => {
    let t = safe(s ?? "");
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}…`, size) > w) t = t.slice(0, -1);
    return `${t}…`;
  };
  const text = (s: string, x: number, yy: number, size = 9, f: PDFFont = font, color = INK) => page.drawText(safe(s), { x, y: yy, size, font: f, color });

  // Kepala dokumen
  if (logo) { const h = 32, w = (logo.width / logo.height) * h; page.drawImage(logo, { x: M.left, y: y - h, width: w, height: h }); }
  text("REKAP ATLET", M.left + 104, y - 13, 15, bold, NAVY);
  text(`FONI Pengurus Provinsi DKI Jakarta · ${d.scopeLabel}`, M.left + 104, y - 27, 9.5, font, MUTED);
  y -= 42;
  page.drawRectangle({ x: M.left, y, width: 46, height: 3, color: ORANGE });
  page.drawLine({ start: { x: M.left + 46, y: y + 1.5 }, end: { x: M.left + W, y: y + 1.5 }, thickness: 0.6, color: LINE });
  y -= 15;
  const nL = d.rows.filter((r) => r.gender === "L").length, nP = d.rows.filter((r) => r.gender === "P").length;
  const notes = d.rows.filter((r) => ageInfo(r).note).length;
  text(`Filter: ${d.filterText}`, M.left, y, 8.5, font, MUTED); y -= 11;
  text(`Dicetak: ${wib(d.generatedAt)} · ${d.rows.length} atlet (putra ${nL}, putri ${nP})${notes ? ` · ${notes} atlet perlu perhatian kelas` : ""}${d.truncated ? " · dibatasi 5.000 baris pertama" : ""}`, M.left, y, 8.5, font, MUTED); y -= 16;

  type Col = { header: string; width: number; align?: "left" | "right" | "center"; get: (r: RecapRow, i: number) => string; color?: (r: RecapRow) => ReturnType<typeof rgb> };
  const cols: Col[] = [
    { header: "No", width: 26, align: "right", get: (_r, i) => String(i + 1) },
    { header: "Nama atlet", width: 0, get: (r) => r.name },
    { header: "L/P", width: 24, align: "center", get: (r) => genderLabel(r.gender) },
    { header: "Kelas", width: 34, align: "center", get: (r) => r.class },
    { header: "Usia", width: 28, align: "center", get: (r) => { const a = ageInfo(r).age; return a === null ? "–" : String(a); } },
    { header: "Catatan kelas", width: 104, get: (r) => ageInfo(r).note, color: () => RED },
    ...(d.showKlub ? [{ header: "Klub", width: 126, get: (r: RecapRow) => r.klub_name }] : []),
    ...(d.showRegion ? [{ header: "Wilayah", width: 78, get: (r: RecapRow) => r.region }] : []),
    { header: "No. FiDi", width: 82, get: (r) => r.member_no ?? "" },
    { header: "Status", width: 44, get: (r) => statusLabel(r.status) },
    ...(d.systems.length ? [{ header: "Poin", width: 36, align: "right" as const, get: (r: RecapRow) => String(r.points_total ?? 0) }] : []),
    { header: "Delegasi", width: 42, align: "right", get: (r) => (r.delegation_count ? String(r.delegation_count) : "–") },
  ];
  cols[1].width = Math.max(110, W - cols.reduce((n, c) => n + c.width, 0));

  const size = 8, rowH = size + 8;
  const header = () => {
    page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: NAVY });
    let x = M.left;
    for (const c of cols) { const t = fit(c.header, bold, size, c.width - 8); const tw = bold.widthOfTextAtSize(t, size); page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font: bold, color: rgb(1, 1, 1) }); x += c.width; }
    y -= rowH;
  };
  header();
  d.rows.forEach((r, ri) => {
    if (y - rowH < M.bottom) { page = pdf.addPage(PAGE); y = PAGE[1] - M.top; header(); }
    if (ri % 2 === 1) page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: ZEBRA });
    let x = M.left;
    for (const c of cols) {
      const t = fit(c.get(r, ri), font, size, c.width - 8); const tw = font.widthOfTextAtSize(t, size);
      page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font, color: c.color ? c.color(r) : INK });
      x += c.width;
    }
    page.drawLine({ start: { x: M.left, y: y - rowH }, end: { x: M.left + W, y: y - rowH }, thickness: 0.4, color: LINE });
    y -= rowH;
  });
  if (!d.rows.length) { y -= 14; text("Tidak ada atlet sesuai filter.", M.left, y, 10, font, MUTED); }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M.left, y: 30 }, end: { x: PAGE[0] - M.right, y: 30 }, thickness: 0.5, color: LINE });
    p.drawText(safe(`SISDAT FONI DKI Jakarta · Rekap Atlet · ${d.scopeLabel} · dokumen internal`), { x: M.left, y: 18, size: 7.5, font, color: MUTED });
    const lbl = `Halaman ${i + 1} dari ${pages.length}`;
    p.drawText(lbl, { x: PAGE[0] - M.right - font.widthOfTextAtSize(lbl, 7.5), y: 18, size: 7.5, font, color: MUTED });
  });
  return pdf.save();
}
