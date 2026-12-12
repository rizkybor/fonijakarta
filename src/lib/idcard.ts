import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, pushGraphicsState, popGraphicsState, moveTo, appendBezierCurve, closePath, clip, endPath, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import sharp from "sharp";
import { zipSync } from "fflate";
import { topoLines } from "@/lib/topo";
import { WORDMARK_DOTS, WORDMARK_H, WORDMARK_PATHS, WORDMARK_W } from "@/lib/fidiWordmark";
import { fmtDate, todayJakartaIso } from "@/lib/datetime";

/**
 * FIDI (FONI DKI Identity), kartu anggota FONI DKI Jakarta: CR80 portrait (54 × 85,6 mm), satu sisi.
 * QR besar di tengah (verifikasi & registrasi ulang event), foto kecil bulat di kanan bawah.
 * Gaya: minimal dan tenang; putih, tipografi ringan, garis rambut, foto bersudut lembut, aksen oranye kecil.
 * Font standar PDF (tanpa embed) agar file kecil.
 */
export type CardPerson = {
  kind: "atlet" | "sdm";
  memberNo: string;
  name: string;
  /** Baris di bawah nama, mis. "Atlet · M21 · Putra" */
  title: string;
  klub: string;
  region: string;
  photo?: string | null;
  details: [string, string][];
  validUntil: string;
  verifyUrl: string;
};

export { SITE_URL } from "@/lib/site";
import { SITE_URL } from "@/lib/site";
export const CARD_NAME = "FIDI";
export const CARD_FULL_NAME = "FONI DKI Identity";
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255);
const ORANGE = rgb(250 / 255, 174 / 255, 71 / 255);
const INK = rgb(17 / 255, 24 / 255, 39 / 255);
const GREY = rgb(107 / 255, 114 / 255, 128 / 255);
const LIGHT = rgb(156 / 255, 163 / 255, 175 / 255);
const WHITE = rgb(1, 1, 1);
const W = 153.07, H = 242.65, M = 11; // pt; M = margin

let logoCache: Buffer | null = null;
async function logoPng(): Promise<Buffer> {
  if (logoCache) return logoCache;
  const src = await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"));
  logoCache = await sharp(src).trim().resize({ width: 200, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toBuffer();
  return logoCache;
}

/** Foto bulat (dimasker lingkaran, di-flatten ke putih lalu JPEG kecil). */
async function photoJpeg(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 10 * 1024 * 1024) return null;
    const d = 360;
    const mask = Buffer.from(`<svg width="${d}" height="${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2}" fill="#fff"/></svg>`);
    // sharp menjalankan flatten sebelum composite apa pun urutannya, jadi masker dulu (PNG alpha), lalu ratakan ke putih.
    // failOn "none": foto ponsel kadang JPEG bercacat kecil (mis. "Invalid SOS parameters") yang tetap tampil di peramban;
    // tanpa ini sharp menolaknya dan kartu jatuh ke siluet.
    const masked = await sharp(buf, { failOn: "none" }).rotate().resize(d, d, { fit: "cover", position: "attention" }).ensureAlpha()
      .composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    return await sharp(masked).flatten({ background: "#ffffff" }).jpeg({ quality: 76, mozjpeg: true }).toBuffer();
  } catch (e) {
    console.error("[idcard] foto gagal diproses:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Gambar dipotong lingkaran sungguhan (clipping path), jadi tidak ada sudut putih di atas latar bersemburat. */
function drawImageInCircle(page: PDFPage, img: PDFImage, cx: number, cy: number, r: number) {
  const k = 0.5523 * r; // kurva Bézier pendekatan lingkaran
  page.pushOperators(
    pushGraphicsState(),
    moveTo(cx + r, cy),
    appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r),
    appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
    appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r),
    appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
    closePath(), clip(), endPath(),
  );
  page.drawImage(img, { x: cx - r, y: cy - r, width: r * 2, height: r * 2 });
  page.pushOperators(popGraphicsState());
}

/** Wordmark "fidi" dengan tinggi `h` pt; (x, yBottom) = pojok kiri-bawah. */
function drawWordmark(page: PDFPage, x: number, yBottom: number, h: number, color = NAVY) {
  const s = h / WORDMARK_H;
  for (const d of WORDMARK_PATHS) page.drawSvgPath(d, { x, y: yBottom + h, scale: s, color });
  for (const c of WORDMARK_DOTS) page.drawCircle({ x: x + c.cx * s, y: yBottom + h - c.cy * s, size: c.r * s, color: ORANGE });
  return (WORDMARK_W * s);
}

/**
 * Kepala kartu: blok kiri (wordmark fidi + "FONI DKI IDENTITY") dan logo FONI kanan dibuat sejajar & sama tinggi —
 * logo menempati tinggi yang persis sama dengan blok kiri (atas wordmark s.d. dasar teks kecil). Mengembalikan wmY.
 */
function drawHeader(f: PDFPage, reg: PDFFont, logo: PDFImage): number {
  const wmH = 10.5, top = H - 3 - 9, wmY = top - wmH;
  const base = wmY - 6.5;                              // garis dasar "FONI DKI IDENTITY"
  drawWordmark(f, M, wmY, wmH);
  eyebrow(f, reg, CARD_FULL_NAME, M + 0.5, base, 3.3, LIGHT);
  const blockH = top - base;
  const lr = logo.scale(blockH / logo.height);
  f.drawImage(logo, { x: W - M - lr.width, y: base, width: lr.width, height: lr.height });
  return wmY;
}

function fitText(font: PDFFont, text: string, size: number, maxWidth: number): { text: string; size: number } {
  let s = size;
  while (s > 4.5 && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.5;
  if (font.widthOfTextAtSize(text, s) <= maxWidth) return { text, size: s };
  let t = text;
  while (t.length > 3 && font.widthOfTextAtSize(`${t}…`, s) > maxWidth) t = t.slice(0, -1);
  return { text: `${t}…`, size: s };
}
/**
 * Nama untuk kartu: bila terlalu panjang pada ukuran `size`, nama belakang disingkat menjadi inisial
 * satu per satu dari belakang (nama depan tetap utuh), lalu baru diperkecil.
 * "Muhammad Rizky Adiwinata Nugroho" -> "Muhammad Rizky Adiwinata N." -> "Muhammad Rizky A. N." ...
 */
export function displayName(font: PDFFont, name: string, size: number, maxWidth: number): string {
  const clean = name.replace(/\s+/g, " ").trim();
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  const words = clean.split(" ");
  for (let keep = words.length - 1; keep >= 1; keep--) {
    const t = [...words.slice(0, keep), ...words.slice(keep).map((w) => `${w[0].toUpperCase()}.`)].join(" ");
    if (font.widthOfTextAtSize(t, size) <= maxWidth) return t;
  }
  return [words[0], ...words.slice(1).map((w) => `${w[0].toUpperCase()}.`)].join(" ");
}
function centered(page: PDFPage, font: PDFFont, text: string, y: number, size: number, color = INK, maxWidth = W - 2 * M) {
  const f = fitText(font, text, size, maxWidth);
  page.drawText(f.text, { x: (W - font.widthOfTextAtSize(f.text, f.size)) / 2, y, size: f.size, font, color });
}
/** Label kecil kapital berjarak lebar (gaya "eyebrow"). */
function eyebrow(page: PDFPage, font: PDFFont, text: string, x: number, y: number, size = 3.8, color = LIGHT) {
  const t = text.toUpperCase(); let cx = x;
  for (const ch of t) { page.drawText(ch, { x: cx, y, size, font, color }); cx += font.widthOfTextAtSize(ch, size) + size * 0.22; }
  return cx - x;
}
/** Bendera kontrol mini penuh warna sebagai "tanda tangan" kecil. (x, y) = pojok kiri-bawah. */
function miniFlag(page: PDFPage, x: number, y: number, s = 7) {
  page.drawRectangle({ x, y, width: s, height: s, color: WHITE, borderColor: WHITE, borderWidth: 0.4 });
  page.drawSvgPath(`M 0 ${s} L ${s} 0 L ${s} ${s} Z`, { x, y: y + s, color: ORANGE });
}
/** Persegi panjang bersudut bulat. (x, y) = pojok kiri-bawah. */
function roundRect(page: PDFPage, x: number, y: number, w: number, h: number, r: number, o: { color?: ReturnType<typeof rgb>; borderColor?: ReturnType<typeof rgb>; borderWidth?: number; opacity?: number }) {
  const d = `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`;
  page.drawSvgPath(d, { x, y: y + h, ...o });
}

/** Tinggi pita kaki (pt) & skala render bitmap-nya. */
const BAND = 46, BAND_SCALE = 5;
let bandCache: Buffer | null = null;
/** Pita kaki: navy bergradasi + pendar + kontur peta samar (senada dengan sertifikat), JPEG sekali per proses. */
async function bandJpeg(): Promise<Buffer> {
  if (bandCache) return bandCache;
  const w = W, h = BAND;
  const lines = topoLines(w, h, [
    { x: w * 0.12, y: h * 1.25, r: 70, rings: 6, seed: 3 },
    { x: w * 1.02, y: h * -0.3, r: 60, rings: 5, seed: 9 },
  ], { levels: 6, indexEvery: 3 });
  const paths = lines.map((l) => `<path d="${l.d}" fill="none" stroke="#ffffff" stroke-opacity="${l.index ? 0.16 : 0.09}" stroke-width="${l.index ? 0.45 : 0.3}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * BAND_SCALE}" height="${h * BAND_SCALE}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#11117d"/><stop offset="0.55" stop-color="#080859"/><stop offset="1" stop-color="#04043a"/></linearGradient>
    <radialGradient id="g" cx="0.95" cy="0.1" r="0.8"><stop offset="0" stop-color="#3a3ab8" stop-opacity="0.45"/><stop offset="1" stop-color="#3a3ab8" stop-opacity="0"/></radialGradient>
    <radialGradient id="o" cx="0.02" cy="1" r="0.7"><stop offset="0" stop-color="#faae47" stop-opacity="0.14"/><stop offset="1" stop-color="#faae47" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#n)"/><rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#o)"/>
  ${paths}
</svg>`;
  bandCache = await sharp(Buffer.from(svg)).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
  return bandCache;
}

/**
 * Latar putih bertekstur emboss: gelombang sejajar (wave) yang tampak timbul — tiap garis digambar
 * dua kali (bayangan abu kanan-bawah + kilau putih kiri-atas) di atas dasar putih keabuan. Vektor, jadi PDF tetap kecil.
 * Kontras sengaja rendah agar teks & QR tetap terbaca. Anggota & pengurus memakai irama gelombang berbeda.
 */
const EMBOSS_BASE = rgb(0.966, 0.97, 0.98), EMBOSS_SHADOW = rgb(0.83, 0.85, 0.9);
const waveCache = new Map<string, string[]>();
function wavePaths(variant: "anggota" | "pengurus"): string[] {
  const hit = waveCache.get(variant);
  if (hit) return hit;
  const v = variant === "anggota"
    ? { gap: 5.2, amp: 2.6, len: 46, drift: 0.22, swell: 0.9 }
    : { gap: 5.2, amp: 3.2, len: 58, drift: -0.18, swell: 1.3 };
  const out: string[] = [];
  const step = 1.5;
  for (let k = -2, y0 = -2 * v.gap; y0 < H + 2 * v.gap; k++, y0 = k * v.gap) {
    let d = "";
    for (let x = -2; x <= W + 2; x += step) {
      // Gelombang utama + ayunan lambat ke bawah kartu, fase bergeser per baris → pola mengalir.
      const y = y0 + v.amp * Math.sin((2 * Math.PI * x) / v.len + k * v.drift) + v.swell * Math.sin((2 * Math.PI * (x + y0 * 0.6)) / (W * 1.4));
      d += `${d ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    }
    out.push(d);
  }
  waveCache.set(variant, out);
  return out;
}
function embossBackground(page: PDFPage, variant: "anggota" | "pengurus") {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: EMBOSS_BASE });
  const d = 0.26; // jarak bayangan/kilau (pt)
  for (const path of wavePaths(variant)) {
    page.drawSvgPath(path, { x: d, y: H - d, borderColor: EMBOSS_SHADOW, borderWidth: 0.34, borderOpacity: 0.6 });
    page.drawSvgPath(path, { x: -d, y: H + d, borderColor: WHITE, borderWidth: 0.34, borderOpacity: 0.95 });
  }
}

/** Teks kapital berjarak lebar, rata tengah pada cx; mengecil bila melebihi maxW. Mengembalikan lebar. */
function spacedCenter(page: PDFPage, font: PDFFont, text: string, cx: number, y: number, size: number, color: ReturnType<typeof rgb>, maxW: number, track = 0.16) {
  const t = text.toUpperCase();
  const width = (s: number) => [...t].reduce((n, ch) => n + font.widthOfTextAtSize(ch, s) + s * track, 0) - size * track;
  let s = size; while (s > 3 && width(s) > maxW) s -= 0.2;
  const tw = width(s); let x = cx - tw / 2;
  for (const ch of t) { page.drawText(ch, { x, y, size: s, font, color }); x += font.widthOfTextAtSize(ch, s) + s * track; }
  return tw;
}

export async function buildIdCard(p: CardPerson): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${CARD_NAME} ${p.memberNo} – ${p.name}`);
  pdf.setSubject(CARD_FULL_NAME);
  pdf.setAuthor("FONI DKI Jakarta");
  pdf.setProducer("fonijakarta.web.id");
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const logo = await pdf.embedPng(await logoPng());
  const band = await pdf.embedJpg(await bandJpeg());
  // Resolusi tinggi agar tajam saat dicetak besar (dipindai di registrasi ulang).
  const qr = await pdf.embedPng(await QRCode.toBuffer(p.verifyUrl, { type: "png", errorCorrectionLevel: "M", margin: 0, scale: 10, color: { dark: "#0b0b3b", light: "#ffffff" } }));
  const photoBuf = await photoJpeg(p.photo);
  const photo: PDFImage | null = photoBuf ? await pdf.embedJpg(photoBuf) : null;

  const f = pdf.addPage([W, H]);
  embossBackground(f, "anggota");

  // ---- kepala: strip navy tipis + aksen oranye, wordmark kiri, logo FONI kanan ----
  f.drawRectangle({ x: 0, y: H - 3, width: W, height: 3, color: NAVY });
  f.drawRectangle({ x: W - M - 20, y: H - 3, width: 20, height: 3, color: ORANGE });
  const wmY = drawHeader(f, reg, logo);

  // ---- QR di tengah: panel abu sangat muda, ubin putih (quiet zone), sudut bidik ----
  const qs = 72, quiet = 6, tile = qs + 2 * quiet;
  const panelW = tile + 16, panelH = tile + 20;
  const panelX = (W - panelW) / 2, panelTop = wmY - 13, panelY = panelTop - panelH;
  roundRect(f, panelX, panelY, panelW, panelH, 7, { color: rgb(0.955, 0.96, 0.975) });
  const tx = (W - tile) / 2, ty = panelTop - 8 - tile;
  roundRect(f, tx, ty, tile, tile, 3.5, { color: WHITE, borderColor: rgb(0.88, 0.9, 0.94), borderWidth: 0.4 });
  f.drawImage(qr, { x: tx + quiet, y: ty + quiet, width: qs, height: qs });
  const arm = 9, g = 3.2, cb = (x: number, y: number, dx: number, dy: number, c: ReturnType<typeof rgb>) => {
    f.drawLine({ start: { x, y }, end: { x: x + dx * arm, y }, thickness: 1.2, color: c, lineCap: 1 });
    f.drawLine({ start: { x, y }, end: { x, y: y + dy * arm }, thickness: 1.2, color: c, lineCap: 1 });
  };
  cb(tx - g, ty + tile + g, 1, -1, NAVY); cb(tx + tile + g, ty + tile + g, -1, -1, NAVY);
  cb(tx - g, ty - g, 1, 1, NAVY); cb(tx + tile + g, ty - g, -1, 1, ORANGE);
  spacedCenter(f, bold, "Pindai untuk verifikasi", W / 2, panelY + 4.6, 3.3, rgb(0.45, 0.48, 0.58), panelW - 12, 0.2);

  // ---- identitas ----
  let y = panelY - 12.5;
  const NAME_SIZE = 10;
  centered(f, bold, displayName(bold, p.name, NAME_SIZE, W - 2 * M), y, NAME_SIZE, NAVY);
  // chip kategori (mis. ATLET · KELAS M21 · PUTRA)
  y -= 12;
  // tanpa latar (teks saja di atas pola gelombang)
  const chipText = p.title.replace(/\s*·\s*/g, "  ·  ");
  spacedCenter(f, bold, chipText, W / 2, y, 4, NAVY, W - 2 * M, 0.14);
  y -= 13; centered(f, bold, p.klub, y, 6.2, INK);
  y -= 7.5; centered(f, reg, p.region, y, 5, GREY);

  // ---- kaki: pita navy + nomor anggota + foto bulat berbingkai putih ----
  f.drawImage(band, { x: 0, y: 0, width: W, height: BAND });
  f.drawRectangle({ x: M, y: BAND - 1.4, width: 24, height: 1.4, color: ORANGE });
  miniFlag(f, M, 27.5, 5.2);
  const no = fitText(bold, p.memberNo, 8.6, W - 2 * M - 40);
  f.drawText(no.text, { x: M, y: 16, size: no.size, font: bold, color: WHITE });
  f.drawText(p.kind === "atlet" ? "Atlet FONI DKI Jakarta" : "Tenaga Ahli FONI DKI Jakarta", { x: M, y: 8.6, size: 3.6, font: reg, color: rgb(0.66, 0.68, 0.82) });
  const pr = 14, pcx = W - M - pr, pcy = BAND / 2;
  f.drawCircle({ x: pcx, y: pcy, size: pr + 2, color: WHITE });
  f.drawCircle({ x: pcx, y: pcy, size: pr + 3.4, borderColor: ORANGE, borderWidth: 0.6 });
  f.drawCircle({ x: pcx, y: pcy, size: pr, color: rgb(0.93, 0.94, 0.96) });
  if (photo) drawImageInCircle(f, photo, pcx, pcy, pr);
  else {
    f.drawCircle({ x: pcx, y: pcy + pr * 0.22, size: pr * 0.3, color: rgb(0.8, 0.82, 0.87) });
    f.drawEllipse({ x: pcx, y: pcy - pr * 0.5, xScale: pr * 0.54, yScale: pr * 0.32, color: rgb(0.8, 0.82, 0.87) });
  }

  return pdf.save({ useObjectStreams: true });
}

/* ---------- FiDi Pengurus ---------- */
/**
 * Kartu pengurus FONI DKI Jakarta: tanpa foto dan tanpa QR besar (tidak dipakai registrasi ulang).
 * Nama & jabatan menjadi fokus; QR kecil di pita kaki hanya untuk verifikasi.
 */
export type PengurusCard = { memberNo: string; name: string; position: string; level: string; unit: string; verifyUrl: string };

/** Pecah nama menjadi maksimal 2 baris yang muat pada `size`. */
function twoLines(font: PDFFont, text: string, size: number, maxW: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (font.widthOfTextAtSize(clean, size) <= maxW) return [clean];
  const words = clean.split(" ");
  for (let i = words.length - 1; i > 0; i--) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    if (font.widthOfTextAtSize(a, size) <= maxW && font.widthOfTextAtSize(b, size) <= maxW) return [a, b];
  }
  return [displayName(font, clean, size, maxW)];
}

const PBAND = 62;
let pbandCache: Buffer | null = null;
async function pengurusBandJpeg(): Promise<Buffer> {
  if (pbandCache) return pbandCache;
  const w = W, h = PBAND;
  const lines = topoLines(w, h, [
    { x: w * 0.1, y: h * 1.2, r: 80, rings: 7, seed: 5 },
    { x: w * 1.05, y: h * -0.2, r: 70, rings: 6, seed: 11 },
  ], { levels: 6, indexEvery: 3 });
  const paths = lines.map((l) => `<path d="${l.d}" fill="none" stroke="#ffffff" stroke-opacity="${l.index ? 0.16 : 0.09}" stroke-width="${l.index ? 0.45 : 0.3}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * BAND_SCALE}" height="${h * BAND_SCALE}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#11117d"/><stop offset="0.55" stop-color="#080859"/><stop offset="1" stop-color="#04043a"/></linearGradient>
    <radialGradient id="o" cx="0.02" cy="1" r="0.7"><stop offset="0" stop-color="#faae47" stop-opacity="0.16"/><stop offset="1" stop-color="#faae47" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#n)"/><rect width="${w}" height="${h}" fill="url(#o)"/>
  ${paths}
</svg>`;
  pbandCache = await sharp(Buffer.from(svg)).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
  return pbandCache;
}

export async function buildPengurusCard(p: PengurusCard): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${CARD_NAME} Pengurus ${p.memberNo} – ${p.name}`);
  pdf.setSubject(`${CARD_FULL_NAME} · Pengurus`);
  pdf.setAuthor("FONI DKI Jakarta");
  pdf.setProducer("fonijakarta.web.id");
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const logo = await pdf.embedPng(await logoPng());
  const band = await pdf.embedJpg(await pengurusBandJpeg());
  const qr = await pdf.embedPng(await QRCode.toBuffer(p.verifyUrl, { type: "png", errorCorrectionLevel: "M", margin: 0, scale: 6, color: { dark: "#0b0b3b", light: "#ffffff" } }));

  const f = pdf.addPage([W, H]);
  embossBackground(f, "pengurus");

  // ---- kepala (sama dengan FiDi anggota) ----
  f.drawRectangle({ x: 0, y: H - 3, width: W, height: 3, color: NAVY });
  f.drawRectangle({ x: W - M - 20, y: H - 3, width: 20, height: 3, color: ORANGE });
  const wmY = drawHeader(f, reg, logo);

  // ---- isi: penanda, nama (maks 2 baris, ukuran menyesuaikan), garis oranye, jabatan, kelompok, unit ----
  const maxW = W - 2 * M;
  let NAME = 13, lines = twoLines(bold, p.name, NAME, maxW);
  while (lines.length === 1 && bold.widthOfTextAtSize(lines[0], NAME) > maxW && NAME > 9) { NAME -= 0.5; lines = twoLines(bold, p.name, NAME, maxW); }
  for (let sz = 13; sz >= 9.5 && (lines.length > 1 || /\.\s|\.$/.test(lines[0])); sz -= 0.5) {
    const t = twoLines(bold, p.name, sz, maxW);
    if (t.length === 2 || !/\.\s|\.$/.test(t[0])) { NAME = sz; lines = t; break; }
  }
  const lineGap = NAME + 2.5;
  const tagH = 10;
  // tinggi blok dari atas penanda hingga baris unit
  const blockH = tagH + 20 + lines.length * lineGap + 2 + 13 + 9.5 + 15 + 4;
  const areaTop = wmY - 12, areaBottom = PBAND + 6;
  let y = areaTop - Math.max(0, (areaTop - areaBottom - blockH) / 2) - tagH + 3;
  const tag = "Identitas Pengurus";
  const tw = spacedWidth(bold, tag, 4.4, 0.22) + 14;
  roundRect(f, (W - tw) / 2, y - 3, tw, tagH, tagH / 2, { color: NAVY });
  spacedCenter(f, bold, tag, W / 2, y, 4.4, WHITE, tw - 8, 0.22);
  y -= 20 + NAME * 0.7;
  for (const ln of lines) { centered(f, bold, ln, y, NAME, NAVY, maxW); y -= lineGap; }
  y += lineGap - NAME * 0.25 - 8;
  f.drawRectangle({ x: W / 2 - 10, y, width: 20, height: 1.3, color: ORANGE });
  y -= 13;
  centered(f, bold, p.position, y, 7.6, INK, maxW);
  y -= 9.5;
  centered(f, reg, p.level, y, 5.6, GREY, maxW);
  y -= 15;
  spacedCenter(f, bold, p.unit, W / 2, y, 4.2, rgb(0.45, 0.48, 0.58), maxW, 0.18);

  // ---- kaki: pita navy + nomor pengurus + QR kecil verifikasi ----
  f.drawImage(band, { x: 0, y: 0, width: W, height: PBAND });
  f.drawRectangle({ x: M, y: PBAND - 1.4, width: 24, height: 1.4, color: ORANGE });
  miniFlag(f, M, 38, 5.2);
  eyebrow(f, reg, "No. pengurus", M + 8.2, 39.1, 3.4, rgb(0.72, 0.74, 0.86));
  const qs = 30, qt = qs + 6, qx = W - M - qt, qy = (PBAND - qt) / 2 - 1;
  const no = fitText(bold, p.memberNo, 10, qx - M - 6);
  f.drawText(no.text, { x: M, y: 24, size: no.size, font: bold, color: WHITE });
  f.drawText("Pengurus FONI DKI Jakarta", { x: M, y: 15, size: 3.8, font: reg, color: rgb(0.66, 0.68, 0.82) });
  f.drawText("Pindai QR untuk verifikasi", { x: M, y: 9, size: 3.4, font: reg, color: rgb(0.55, 0.57, 0.72) });
  roundRect(f, qx, qy, qt, qt, 2.5, { color: WHITE });
  f.drawImage(qr, { x: qx + 3, y: qy + 3, width: qs, height: qs });

  return pdf.save({ useObjectStreams: true });
}

export type PengurusCardRow = { id: string; member_no: string | null; name: string; position: string; level: string };
export { pengurusFidiEligible } from "@/lib/fidiPengurus";
export function pengurusCard(r: PengurusCardRow, unit: string): PengurusCard {
  return { memberNo: r.member_no ?? "–", name: r.name, position: r.position, level: r.level, unit, verifyUrl: `${SITE_URL}/verifikasi/${r.member_no ?? ""}` };
}
export const pengurusCardFilename = (p: PengurusCard) => `${p.memberNo} - ${p.name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)}.pdf`;

/** Lebar teks kapital berjarak (sama dengan spacedCenter). */
function spacedWidth(font: PDFFont, text: string, size: number, track = 0.14) {
  return [...text.toUpperCase()].reduce((n, ch) => n + font.widthOfTextAtSize(ch, size) + size * track, 0) - size * track;
}

export const pdfResponse = (bytes: Uint8Array, filename: string) =>
  new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "private, no-store" } });

export const safeFilename = (s: string) => s.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60);

/* ---------- Pembentuk data kartu dari baris database ---------- */
export type AthleteCardRow = { id: string; member_no: string | null; iof_id?: string | null; name: string; gender: string; class: string; photo: string | null; status: string; klub_name: string; region: string;
  birth_date: string | null; birth_place: string | null; si_card: string | null; joined_at: string | null;
  phone?: string | null; email?: string | null; address?: string | null };
export type SdmCardRow = { id: string; member_no?: string | null; name: string; role: string; club: string; region: string; phone: string; photo?: string | null; certified?: boolean | null };

const validUntil = () => `31 Des ${new Date().getFullYear() + 1}`;

export function athleteCard(a: AthleteCardRow): CardPerson {
  return {
    kind: "atlet", memberNo: a.member_no ?? "–", name: a.name, title: `Atlet · Kelas ${a.class} · ${a.gender === "L" ? "Putra" : "Putri"}`,
    klub: a.klub_name, region: a.region, photo: a.photo,
    details: [
      ...(a.birth_date ? [["Tanggal lahir", `${a.birth_place ? `${a.birth_place}, ` : ""}${fmtDate(a.birth_date, "long")}`] as [string, string]] : []),
      ...(a.iof_id ? [["IOF ID", a.iof_id] as [string, string]] : []),
      ...(a.si_card ? [["SI card", a.si_card] as [string, string]] : []),
      ...(a.joined_at ? [["Bergabung", fmtDate(a.joined_at, "long")] as [string, string]] : []),
      ["Status", a.status === "active" ? "Aktif" : "Nonaktif"],
    ],
    validUntil: validUntil(), verifyUrl: `${SITE_URL}/verifikasi/${a.member_no ?? ""}`,
  };
}
export function sdmCard(s: SdmCardRow, roleLabel: string): CardPerson {
  return {
    kind: "sdm", memberNo: s.member_no ?? "–", name: s.name, title: s.certified === false ? `Tenaga ahli · ${roleLabel.replace(/\s*\(.*\)/, "")}` : `${roleLabel.replace(/\s*\(.*\)/, "")} tersertifikasi`,
    klub: s.club, region: s.region, photo: s.photo,
    details: [["Bidang keahlian", roleLabel], ["Status", s.certified === false ? "Belum tersertifikasi" : "Tersertifikasi"], ["Telepon", s.phone]],
    validUntil: validUntil(), verifyUrl: `${SITE_URL}/verifikasi/${s.member_no ?? ""}`,
  };
}

/* ---------- Penamaan file otomatis ---------- */
/** Nama file aman tapi tetap terbaca: "FIDI-A-P-00012 - Rafi Adiwinata.pdf" */
export const cardFilename = (p: CardPerson) => `${p.memberNo} - ${p.name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)}.pdf`;
const folderName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
/** Folder di dalam ZIP: "Jakarta Pusat/Monas Orienteering Club/" (atlet) atau "Jakarta Pusat/" (SDM). */
export const cardFolder = (p: CardPerson) => (p.kind === "atlet" ? `${folderName(p.region)}/${folderName(p.klub)}/` : `${folderName(p.region)}/`);
/** Nama berkas batch: "FIDI-Atlet-Monas Orienteering Club-20261130.zip" */
export const batchFilename = (kind: "atlet" | "sdm", scope: string, ext: "zip" | "pdf") =>
  `FIDI-${kind === "atlet" ? "Atlet" : "Tenaga Ahli"}-${folderName(scope) || "Pilihan"}-${todayJakartaIso().replace(/-/g, "")}.${ext}`;

/* ---------- Batch ---------- */
export const BATCH_LIMIT = 200;

/** Bangun banyak kartu dengan paralel terbatas (foto diunduh dari storage). */
export async function buildMany(people: CardPerson[], concurrency = 4): Promise<Uint8Array[]> {
  const out: Uint8Array[] = new Array(people.length);
  let next = 0;
  const worker = async () => { while (next < people.length) { const i = next++; out[i] = await buildIdCard(people[i]); } };
  await Promise.all(Array.from({ length: Math.min(concurrency, people.length) }, worker));
  return out;
}

/** ZIP berisi PDF per orang, tersusun per folder wilayah/klub. */
export function zipCards(people: CardPerson[], pdfs: Uint8Array[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  people.forEach((p, i) => { let name = cardFolder(p) + cardFilename(p); if (files[name]) name = name.replace(/\.pdf$/, ` (${i + 1}).pdf`); files[name] = pdfs[i]; });
  return zipSync(files, { level: 0 }); // PDF sudah terkompresi
}

/** Satu PDF gabungan (urut sesuai daftar) untuk dicetak sekaligus. */
export async function mergeCards(pdfs: Uint8Array[], title: string): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setTitle(title); out.setAuthor("FONI DKI Jakarta"); out.setSubject(CARD_FULL_NAME);
  for (const bytes of pdfs) {
    const doc = await PDFDocument.load(bytes);
    const pages = await out.copyPages(doc, doc.getPageIndices());
    for (const pg of pages) out.addPage(pg);
  }
  return out.save({ useObjectStreams: true });
}

export const zipResponse = (bytes: Uint8Array, filename: string) =>
  new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
