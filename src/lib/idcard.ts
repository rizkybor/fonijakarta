import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import sharp from "sharp";

/**
 * ID Card anggota FONI DKI Jakarta: CR80 portrait (54 × 85,6 mm), 2 halaman (depan & belakang).
 * Gaya: putih premium, pola kontur biru halus, aksen oranye. Font standar PDF (tanpa embed) agar file kecil.
 */
export type CardPerson = {
  kind: "atlet" | "sdm";
  memberNo: string;
  name: string;
  /** Baris di bawah nama, mis. "ATLET · M21" atau "MAPPER TERSERTIFIKASI" */
  title: string;
  klub: string;
  region: string;
  photo?: string | null;
  /** Pasangan label/nilai untuk halaman belakang */
  details: [string, string][];
  /** Tahun berlaku s.d. */
  validUntil: string;
  verifyUrl: string;
};

export const SITE_URL = "https://fonijakarta.web.id";
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255);
const ORANGE = rgb(250 / 255, 174 / 255, 71 / 255);
const SLATE = rgb(71 / 255, 85 / 255, 105 / 255);
const MUTED = rgb(148 / 255, 163 / 255, 184 / 255);
const WHITE = rgb(1, 1, 1);
const W = 153.07, H = 242.65; // pt

let logoCache: Buffer | null = null;
async function logoPng(): Promise<Buffer> {
  if (logoCache) return logoCache;
  const src = await readFile(path.join(process.cwd(), "public/logo/logofonidkiwhite.png"));
  logoCache = await sharp(src).resize({ width: 140, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toBuffer();
  return logoCache;
}

async function photoJpeg(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 10 * 1024 * 1024) return null;
    return await sharp(buf).rotate().resize(300, 400, { fit: "cover", position: "attention" }).jpeg({ quality: 74, mozjpeg: true }).toBuffer();
  } catch { return null; }
}

/** Pola kontur peta orienteering: kurva biru sangat tipis. */
function drawContours(page: PDFPage, yFrom: number, yTo: number) {
  const lines = 9;
  for (let i = 0; i < lines; i++) {
    const y = yFrom + ((yTo - yFrom) * (i + 0.5)) / lines;
    const amp = 6 + (i % 3) * 3, sh = (i * 17) % 40;
    const d = `M -10 ${y} C ${20 + sh} ${y - amp}, ${50 + sh} ${y + amp}, ${80 + sh} ${y - amp / 2} S ${130 + sh} ${y + amp}, ${W + 20} ${y - amp / 3}`;
    page.drawSvgPath(d, { borderColor: NAVY, borderWidth: 0.45, borderOpacity: 0.09, x: 0, y: H });
  }
}

/** Bendera kontrol orienteering kecil (oranye/putih) sebagai tanda merek. */
function drawControlFlag(page: PDFPage, x: number, y: number, s: number) {
  page.drawRectangle({ x, y, width: s, height: s, color: WHITE, borderColor: ORANGE, borderWidth: 0.6 });
  // drawSvgPath: titik asal di kiri-atas, sumbu y ke bawah
  page.drawSvgPath(`M 0 0 L ${s} 0 L 0 ${s} Z`, { color: ORANGE, x, y: y + s });
}

function fitText(font: PDFFont, text: string, size: number, maxWidth: number): { text: string; size: number } {
  let s = size;
  while (s > 5 && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.5;
  if (font.widthOfTextAtSize(text, s) <= maxWidth) return { text, size: s };
  let t = text;
  while (t.length > 3 && font.widthOfTextAtSize(`${t}…`, s) > maxWidth) t = t.slice(0, -1);
  return { text: `${t}…`, size: s };
}
function centered(page: PDFPage, font: PDFFont, text: string, y: number, size: number, color = NAVY, maxWidth = W - 16) {
  const f = fitText(font, text, size, maxWidth);
  page.drawText(f.text, { x: (W - font.widthOfTextAtSize(f.text, f.size)) / 2, y, size: f.size, font, color });
}

export async function buildIdCard(p: CardPerson): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`ID Card ${p.memberNo} – ${p.name}`);
  pdf.setAuthor("FONI DKI Jakarta");
  pdf.setProducer("fonijakarta.web.id");
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const logo = await pdf.embedPng(await logoPng());
  const qrBuf = await QRCode.toBuffer(p.verifyUrl, { type: "png", errorCorrectionLevel: "M", margin: 0, scale: 3, color: { dark: "#080859", light: "#ffffff" } });
  const qr = await pdf.embedPng(qrBuf);
  const photoBuf = await photoJpeg(p.photo);
  const photo: PDFImage | null = photoBuf ? await pdf.embedJpg(photoBuf) : null;

  // ---------- DEPAN ----------
  const f = pdf.addPage([W, H]);
  f.drawRectangle({ x: 0, y: 0, width: W, height: H, color: WHITE });
  drawContours(f, 10, 150);
  // pita atas
  const band = 44;
  f.drawRectangle({ x: 0, y: H - band, width: W, height: band, color: NAVY });
  f.drawRectangle({ x: 0, y: H - band - 2, width: W, height: 2, color: ORANGE });
  const ls = 26, lr = logo.scale(ls / logo.width);
  f.drawImage(logo, { x: 9, y: H - band + (band - lr.height) / 2, width: lr.width, height: lr.height });
  f.drawText("FONI DKI JAKARTA", { x: 9 + ls + 6, y: H - 19, size: 7.6, font: bold, color: WHITE });
  f.drawText("Federasi Orienteering Nasional Indonesia", { x: 9 + ls + 6, y: H - 27.5, size: 4.3, font: reg, color: WHITE, opacity: 0.8 });
  f.drawText(p.kind === "atlet" ? "KARTU ANGGOTA ATLET" : "KARTU TENAGA AHLI", { x: 9 + ls + 6, y: H - 36, size: 4.6, font: bold, color: ORANGE });

  // foto
  const pw = 62, ph = 82, px = (W - pw) / 2, py = H - band - 14 - ph;
  f.drawRectangle({ x: px - 2, y: py - 2, width: pw + 4, height: ph + 4, color: WHITE, borderColor: NAVY, borderWidth: 0.8 });
  if (photo) f.drawImage(photo, { x: px, y: py, width: pw, height: ph });
  else {
    f.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(0.95, 0.96, 0.98) });
    f.drawCircle({ x: px + pw / 2, y: py + ph * 0.64, size: 11, color: rgb(0.8, 0.83, 0.88) });
    f.drawEllipse({ x: px + pw / 2, y: py + ph * 0.28, xScale: 20, yScale: 13, color: rgb(0.8, 0.83, 0.88) });
  }
  f.drawRectangle({ x: px + pw + 2 - 10, y: py - 2 - 3, width: 12, height: 3, color: ORANGE });

  // nama & keterangan
  let y = py - 16;
  centered(f, bold, p.name.toUpperCase(), y, 9.5, NAVY);
  y -= 9; centered(f, bold, p.title.toUpperCase(), y, 5.6, ORANGE);
  y -= 8.5; centered(f, reg, p.klub, y, 5.8, SLATE);
  y -= 7; centered(f, reg, p.region.toUpperCase(), y, 4.8, MUTED);

  // bawah: nomor anggota + QR + masa berlaku
  const qs = 24;
  f.drawImage(qr, { x: W - 9 - qs, y: 9, width: qs, height: qs });
  f.drawText("NO. ANGGOTA", { x: 9, y: 27, size: 4.2, font: bold, color: MUTED });
  f.drawText(p.memberNo, { x: 9, y: 18.5, size: 7.4, font: bold, color: NAVY });
  f.drawText(`Berlaku s.d. ${p.validUntil}`, { x: 9, y: 10.5, size: 4.4, font: reg, color: SLATE });
  drawControlFlag(f, 9, 36, 6);
  f.drawRectangle({ x: 0, y: 0, width: W, height: 2.2, color: NAVY });

  // ---------- BELAKANG ----------
  const b = pdf.addPage([W, H]);
  b.drawRectangle({ x: 0, y: 0, width: W, height: H, color: WHITE });
  drawContours(b, 20, 200);
  b.drawRectangle({ x: 0, y: H - 16, width: W, height: 16, color: NAVY });
  b.drawText("FONI DKI JAKARTA", { x: 9, y: H - 11, size: 5.6, font: bold, color: WHITE });
  b.drawText(p.kind === "atlet" ? "ANGGOTA ATLET" : "TENAGA AHLI TERSERTIFIKASI", { x: W - 9 - bold.widthOfTextAtSize(p.kind === "atlet" ? "ANGGOTA ATLET" : "TENAGA AHLI TERSERTIFIKASI", 4.4), y: H - 11, size: 4.4, font: bold, color: ORANGE });

  let yy = H - 30;
  const rows: [string, string][] = [["No. anggota", p.memberNo], ["Nama", p.name], ...p.details, ["Klub", p.klub], ["Wilayah", p.region]];
  for (const [k, v] of rows) {
    if (!v) continue;
    b.drawText(k.toUpperCase(), { x: 9, y: yy, size: 3.9, font: bold, color: MUTED });
    const fv = fitText(reg, v, 5.8, W - 18);
    b.drawText(fv.text, { x: 9, y: yy - 7, size: fv.size, font: reg, color: NAVY });
    b.drawLine({ start: { x: 9, y: yy - 10.5 }, end: { x: W - 9, y: yy - 10.5 }, thickness: 0.3, color: rgb(0.9, 0.92, 0.95) });
    yy -= 16;
  }

  const qb = 44;
  b.drawImage(qr, { x: 9, y: 22, width: qb, height: qb });
  const tx = 9 + qb + 6;
  b.drawText("VERIFIKASI", { x: tx, y: 58, size: 4.2, font: bold, color: MUTED });
  b.drawText("Pindai kode QR untuk", { x: tx, y: 51, size: 4.6, font: reg, color: SLATE });
  b.drawText("memastikan keaslian kartu.", { x: tx, y: 45, size: 4.6, font: reg, color: SLATE });
  b.drawText(p.verifyUrl.replace(/^https?:\/\//, ""), { x: tx, y: 36, size: 3.9, font: reg, color: NAVY });
  b.drawLine({ start: { x: tx, y: 27 }, end: { x: W - 9, y: 27 }, thickness: 0.4, color: NAVY });
  b.drawText("Pengurus Provinsi FONI DKI Jakarta", { x: tx, y: 22.5, size: 3.8, font: reg, color: MUTED });

  b.drawText("Kartu ini milik FONI DKI Jakarta dan tidak dapat dipindahtangankan.", { x: 9, y: 12, size: 3.6, font: reg, color: MUTED });
  b.drawText("Bila ditemukan, hubungi pengurus melalui fonijakarta.web.id", { x: 9, y: 7, size: 3.6, font: reg, color: MUTED });
  b.drawRectangle({ x: 0, y: 0, width: W, height: 2.2, color: ORANGE });

  return pdf.save({ useObjectStreams: true });
}

export const pdfResponse = (bytes: Uint8Array, filename: string) =>
  new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "private, no-store" } });

export const safeFilename = (s: string) => s.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60);
