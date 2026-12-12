import "server-only";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { logoJpg, safe } from "@/lib/startListPdf";

/**
 * Daftar pengambilan (racepack / konsumsi) untuk peserta yang sudah Hadir: A4 tegak,
 * kolom Paraf paling kanan dengan baris lebih tinggi dan posisi paraf selang-seling (1. kiri, 2. kanan).
 */
export const PICKUP_KINDS = {
  racepack: { label: "Racepack", title: "PENGAMBILAN RACEPACK" },
  konsumsi: { label: "Konsumsi", title: "PENGAMBILAN KONSUMSI" },
} as const;
export type PickupKind = keyof typeof PICKUP_KINDS;

export type PickupRow = { bib: string; name: string; class: string; club: string };
export type PickupPdfInput = { kind: PickupKind; title: string; dateLabel: string; rows: PickupRow[] };

const PAGE: [number, number] = [595.28, 841.89];
const M = { top: 36, bottom: 44, left: 30, right: 30 };
const NAVY = rgb(26 / 255, 50 / 255, 77 / 255), INK = rgb(0.12, 0.16, 0.23), MUTED = rgb(0.39, 0.45, 0.55),
  LINE = rgb(0.75, 0.8, 0.86), ZEBRA = rgb(0.94, 0.96, 0.98), WHITE = rgb(1, 1, 1);

export async function buildPickupPdf(d: PickupPdfInput): Promise<Uint8Array> {
  const kind = PICKUP_KINDS[d.kind];
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${kind.title} - ${d.title}`); pdf.setAuthor("FONI DKI Jakarta"); pdf.setCreator("FONI DKI Jakarta");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logoBytes = await logoJpg();
  const logo = logoBytes ? await pdf.embedJpg(logoBytes) : null;
  const W = PAGE[0] - M.left - M.right;
  const fit = (s: string, f: PDFFont, size: number, w: number) => {
    let t = safe(s ?? "");
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}…`, size) > w) t = t.slice(0, -1);
    return `${t}…`;
  };
  const right = (page: PDFPage, s: string, yy: number, size: number, f: PDFFont, color: typeof INK, minX: number) => {
    const t = fit(s, f, size, M.left + W - minX); page.drawText(t, { x: M.left + W - f.widthOfTextAtSize(t, size), y: yy, size, font: f, color });
  };

  const cols: { header: string; width: number; align: "left" | "center"; get: (r: PickupRow, i: number) => string }[] = [
    { header: "No.", width: 28, align: "center", get: (_r, i) => String(i + 1) },
    { header: "No. Dada", width: 46, align: "center", get: (r) => r.bib },
    { header: "Nama Peserta", width: 0, align: "left", get: (r) => r.name },
    { header: "Kategori", width: 50, align: "center", get: (r) => r.class },
    { header: "Klub / Asal", width: 130, align: "left", get: (r) => r.club },
    { header: "Paraf", width: 118, align: "center", get: () => "" },
  ];
  const nameCol = cols.find((c) => c.width === 0)!;
  nameCol.width = W - cols.reduce((n, c) => n + c.width, 0);
  const parafX = M.left + W - cols.at(-1)!.width;

  const size = 8.5, rowH = 24, headH = 18;
  let page: PDFPage = pdf.addPage(PAGE);
  let y = PAGE[1] - M.top;

  // Kepala: logo kiri, judul & keterangan rata kanan.
  let textMin = M.left;
  if (logo) { const h = 36, w = (logo.width / logo.height) * h; page.drawImage(logo, { x: M.left, y: y - h + 2, width: w, height: h }); textMin = M.left + w + 20; }
  right(page, kind.title, y - 14, 15, bold, NAVY, textMin);
  right(page, `${d.title.toUpperCase()}${d.dateLabel ? ` | ${d.dateLabel.toUpperCase()}` : ""}`, y - 28, 8, font, MUTED, textMin);
  right(page, `PESERTA HADIR: ${d.rows.length}`, y - 39, 8, font, MUTED, textMin);
  y -= 54;

  const header = () => {
    page.drawRectangle({ x: M.left, y: y - headH, width: W, height: headH, color: NAVY });
    let x = M.left;
    for (const c of cols) {
      const t = fit(c.header, bold, size, c.width - 8), tw = bold.widthOfTextAtSize(t, size);
      page.drawText(t, { x: c.align === "center" ? x + (c.width - tw) / 2 : x + 6, y: y - headH + 6, size, font: bold, color: WHITE });
      x += c.width;
    }
    y -= headH;
  };
  header();
  d.rows.forEach((r, i) => {
    if (y - rowH < M.bottom) { page = pdf.addPage(PAGE); y = PAGE[1] - M.top; header(); }
    if (i % 2 === 1) page.drawRectangle({ x: M.left, y: y - rowH, width: W - cols.at(-1)!.width, height: rowH, color: ZEBRA });
    let x = M.left;
    for (const c of cols) {
      const t = fit(c.get(r, i), font, size, c.width - 10), tw = font.widthOfTextAtSize(t, size);
      if (t) page.drawText(t, { x: c.align === "center" ? x + (c.width - tw) / 2 : x + 6, y: y - rowH / 2 - size / 2 + 2, size, font, color: INK });
      page.drawLine({ start: { x, y }, end: { x, y: y - rowH }, thickness: 0.5, color: LINE });
      x += c.width;
    }
    // Paraf selang-seling: nomor ganjil di kiri, genap di kanan (mudah dibedakan saat menandatangani).
    const pw = cols.at(-1)!.width, odd = i % 2 === 0;
    page.drawText(`${i + 1}.`, { x: parafX + (odd ? 5 : pw / 2 + 3), y: y - 9, size: 6.5, font, color: MUTED });
    page.drawLine({ start: { x: M.left + W, y }, end: { x: M.left + W, y: y - rowH }, thickness: 0.5, color: LINE });
    page.drawLine({ start: { x: M.left, y: y - rowH }, end: { x: M.left + W, y: y - rowH }, thickness: 0.5, color: LINE });
    y -= rowH;
  });

  // Tanda tangan petugas di akhir daftar.
  const signH = 70;
  if (y - signH < M.bottom) { page = pdf.addPage(PAGE); y = PAGE[1] - M.top; }
  const sx = M.left + W - 170;
  page.drawText("Petugas penyerahan,", { x: sx, y: y - 22, size: 8.5, font, color: INK });
  page.drawLine({ start: { x: sx, y: y - 62 }, end: { x: sx + 170, y: y - 62 }, thickness: 0.6, color: MUTED });
  page.drawText("Nama & paraf", { x: sx, y: y - 72, size: 7, font, color: MUTED });

  const pages = pdf.getPages();
  const foot = fit(`${kind.title} — ${d.title.toUpperCase()}`, font, 7, W - 90);
  pages.forEach((p, i) => {
    p.drawText(foot, { x: M.left, y: 20, size: 7, font, color: MUTED });
    const lbl = `Halaman ${i + 1}${pages.length > 1 ? ` dari ${pages.length}` : ""}`;
    p.drawText(lbl, { x: PAGE[0] - M.right - font.widthOfTextAtSize(lbl, 7), y: 20, size: 7, font, color: MUTED });
  });
  return pdf.save();
}
