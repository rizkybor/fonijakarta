import "server-only";

import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { INTERVAL_OPTIONS, type StartListConfig, type StartSlotRow } from "@/lib/startList";

/** PDF daftar waktu mulai (A4 mendatar), format mengikuti start list panitia. */
const PAGE: [number, number] = [841.89, 595.28];
const M = { top: 40, bottom: 46, left: 34, right: 34 };
const NAVY = rgb(26 / 255, 50 / 255, 77 / 255), INK = rgb(0.12, 0.16, 0.23), MUTED = rgb(0.39, 0.45, 0.55),
  LINE = rgb(0.75, 0.8, 0.86), ZEBRA = rgb(0.91, 0.94, 0.97), WHITE = rgb(1, 1, 1);

const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
  .replace(/[^ -ÿ–—‘’“”•…€]/g, "?").replace(/ {2,}/g, " ").trim();

export type StartListPdfInput = { title: string; dateLabel: string; config: StartListConfig; rows: StartSlotRow[] };

export async function buildStartListPdf(d: StartListPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Daftar Start - ${d.title}`); pdf.setAuthor("FONI DKI Jakarta"); pdf.setCreator("FONI DKI Jakarta");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // Logo FONI DKI Jakarta (potongan yang sama dengan ekspor kontingen).
  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    const buf = await sharp(await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"))).extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(460).png().toBuffer();
    logo = await pdf.embedPng(buf);
  } catch { /* tanpa logo */ }
  const W = PAGE[0] - M.left - M.right;
  const fit = (s: string, f: PDFFont, size: number, w: number) => {
    let t = safe(s ?? "");
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}…`, size) > w) t = t.slice(0, -1);
    return `${t}…`;
  };
  const center = (page: PDFPage, s: string, yy: number, size: number, f: PDFFont, color = INK) => {
    const t = fit(s, f, size, W); page.drawText(t, { x: M.left + (W - f.widthOfTextAtSize(t, size)) / 2, y: yy, size, font: f, color });
  };

  const title = d.title.toUpperCase();
  const iv = INTERVAL_OPTIONS.find((o) => o.value === d.config.interval)?.label.toUpperCase() ?? `${d.config.interval} DETIK`;
  const per = d.config.lepas === 1 ? "1 PESERTA SETIAP WAKTU MULAI" : `${d.config.lepas} PESERTA SETIAP WAKTU MULAI`;

  const cols: { header: string; width: number; align: "left" | "center"; get: (r: StartSlotRow) => string }[] = [
    { header: "No.", width: 40, align: "center", get: (r) => String(r.no) },
    { header: "Waktu Mulai", width: 78, align: "center", get: (r) => r.time },
    { header: "Kategori", width: 62, align: "center", get: (r) => r.class },
    { header: "No. Dada", width: 60, align: "center", get: (r) => r.bib },
    { header: "Nama Peserta", width: 0, align: "left", get: (r) => r.name },
    { header: "Klub / Asal", width: 250, align: "left", get: (r) => r.club },
    { header: "Wilayah", width: 92, align: "left", get: (r) => r.region },
  ];
  cols[4].width = W - cols.reduce((n, c) => n + c.width, 0);

  const size = 8, rowH = 16;
  let page: PDFPage = pdf.addPage(PAGE);
  let y = PAGE[1] - M.top;

  if (logo) { const h = 40, w = (logo.width / logo.height) * h; page.drawImage(logo, { x: M.left, y: y - h + 2, width: w, height: h }); }
  center(page, `DAFTAR WAKTU MULAI${d.config.course ? ` — ${d.config.course.toUpperCase()}` : ""}`, y - 16, 17, bold, NAVY);
  center(page, `${title}${d.dateLabel ? ` | ${d.dateLabel.toUpperCase()}` : ""}`, y - 31, 9, font, MUTED);
  center(page, `JUMLAH PESERTA: ${d.rows.length}  |  MULAI: ${d.config.start.replace(":", ".")} WIB  |  INTERVAL: ${iv}  |  ${per}`, y - 42, 9, font, MUTED);
  y -= 58;

  const header = () => {
    page.drawRectangle({ x: M.left, y: y - rowH - 2, width: W, height: rowH + 2, color: NAVY });
    let x = M.left;
    for (const c of cols) {
      const t = fit(c.header, bold, size, c.width - 8), tw = bold.widthOfTextAtSize(t, size);
      page.drawText(t, { x: c.align === "center" ? x + (c.width - tw) / 2 : x + 6, y: y - rowH + 3, size, font: bold, color: WHITE });
      x += c.width;
    }
    y -= rowH + 2;
  };
  header();
  d.rows.forEach((r, i) => {
    if (y - rowH < M.bottom) { page = pdf.addPage(PAGE); y = PAGE[1] - M.top; header(); }
    if (i % 2 === 1) page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: ZEBRA });
    let x = M.left;
    for (const c of cols) {
      const t = fit(c.get(r), font, size, c.width - 10), tw = font.widthOfTextAtSize(t, size);
      page.drawText(t, { x: c.align === "center" ? x + (c.width - tw) / 2 : x + 6, y: y - rowH + 5, size, font, color: INK });
      page.drawLine({ start: { x, y }, end: { x, y: y - rowH }, thickness: 0.4, color: LINE });
      x += c.width;
    }
    page.drawLine({ start: { x: M.left + W, y }, end: { x: M.left + W, y: y - rowH }, thickness: 0.4, color: LINE });
    page.drawLine({ start: { x: M.left, y: y - rowH }, end: { x: M.left + W, y: y - rowH }, thickness: 0.4, color: LINE });
    y -= rowH;
  });

  const pages = pdf.getPages();
  const foot = fit(`DAFTAR START — ${title}`, font, 7.5, W - 90);
  pages.forEach((p, i) => {
    p.drawText(foot, { x: M.left, y: 20, size: 7.5, font, color: MUTED });
    const lbl = `Halaman ${i + 1}${pages.length > 1 ? ` dari ${pages.length}` : ""}`;
    p.drawText(lbl, { x: PAGE[0] - M.right - font.widthOfTextAtSize(lbl, 7.5), y: 20, size: 7.5, font, color: MUTED });
  });
  return pdf.save();
}
