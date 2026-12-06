import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import sharp from "sharp";
import { zipSync } from "fflate";
import { WORDMARK_DOTS, WORDMARK_H, WORDMARK_PATHS, WORDMARK_W } from "@/lib/fidiWordmark";
import { fmtDate, todayJakartaIso } from "@/lib/datetime";

/**
 * FIDI (FONI DKI Identity), kartu anggota FONI DKI Jakarta: CR80 portrait (54 × 85,6 mm), 2 halaman.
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
const HAIR = rgb(229 / 255, 231 / 255, 235 / 255);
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

/** Wordmark "fidi" dengan tinggi `h` pt; (x, yBottom) = pojok kiri-bawah. */
function drawWordmark(page: PDFPage, x: number, yBottom: number, h: number, color = NAVY) {
  const s = h / WORDMARK_H;
  for (const d of WORDMARK_PATHS) page.drawSvgPath(d, { x, y: yBottom + h, scale: s, color });
  for (const c of WORDMARK_DOTS) page.drawCircle({ x: x + c.cx * s, y: yBottom + h - c.cy * s, size: c.r * s, color: ORANGE });
  return (WORDMARK_W * s);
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
function hairline(page: PDFPage, y: number, x1 = M, x2 = W - M) {
  page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness: 0.35, color: HAIR });
}
/**
 * Latar tipis (Opsi B): geometri bendera kontrol diperbesar hingga keluar kartu;
 * satu garis diagonal halus dan separuh kartu bersemburat oranye sangat tipis.
 * `flip` membalik arah agar depan & belakang saling bercermin.
 */
function sweep(page: PDFPage, flip = false) {
  const tri = flip ? `M 0 0 L ${W} ${H} L 0 ${H} Z` : `M 0 ${H} L ${W} 0 L ${W} ${H} Z`;
  page.drawSvgPath(tri, { x: 0, y: H, color: ORANGE, opacity: 0.045 });
  page.drawLine({ start: { x: 0, y: flip ? H : 0 }, end: { x: W, y: flip ? 0 : H }, thickness: 0.6, color: NAVY, opacity: 0.07 });
}
/** Bendera kontrol mini penuh warna sebagai "tanda tangan" kecil. (x, y) = pojok kiri-bawah. */
function miniFlag(page: PDFPage, x: number, y: number, s = 7) {
  page.drawRectangle({ x, y, width: s, height: s, color: WHITE, borderColor: NAVY, borderWidth: 0.5, borderOpacity: 0.5 });
  page.drawSvgPath(`M 0 ${s} L ${s} 0 L ${s} ${s} Z`, { x, y: y + s, color: ORANGE });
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
  const qr = await pdf.embedPng(await QRCode.toBuffer(p.verifyUrl, { type: "png", errorCorrectionLevel: "M", margin: 0, scale: 3, color: { dark: "#111827", light: "#ffffff" } }));
  const photoBuf = await photoJpeg(p.photo);
  const photo: PDFImage | null = photoBuf ? await pdf.embedJpg(photoBuf) : null;
  const kindLabel = p.kind === "atlet" ? "Atlet" : "Tenaga ahli";

  // ---------- DEPAN ----------
  const f = pdf.addPage([W, H]);
  f.drawRectangle({ x: 0, y: 0, width: W, height: H, color: WHITE });
  sweep(f);
  // kepala: wordmark kiri, logo FONI kanan
  const wmH = 11;
  drawWordmark(f, M, H - M - wmH, wmH);
  eyebrow(f, reg, CARD_FULL_NAME, M + 0.5, H - M - wmH - 6.5, 3.4, LIGHT);
  // logo FONI: tinggi ruang kosong di-trim, pusat vertikal disejajarkan dengan pusat wordmark
  const lw = 30, lr = logo.scale(lw / logo.width), wmCenter = H - M - wmH / 2;
  f.drawImage(logo, { x: W - M - lr.width, y: wmCenter - lr.height / 2, width: lr.width, height: lr.height });

  // foto bulat dengan bingkai dua lingkaran (simbol finish orienteering)
  const pd = 74, pr = pd / 2, cx = W / 2, cy = H - 54 - pr;
  f.drawCircle({ x: cx, y: cy, size: pr + 6.5, borderColor: NAVY, borderWidth: 1.1 });
  f.drawCircle({ x: cx, y: cy, size: pr + 2.6, borderColor: ORANGE, borderWidth: 0.9 });
  f.drawCircle({ x: cx, y: cy, size: pr, color: rgb(0.95, 0.95, 0.96) });
  if (photo) f.drawImage(photo, { x: cx - pr, y: cy - pr, width: pd, height: pd });
  else {
    f.drawCircle({ x: cx, y: cy + pr * 0.22, size: 11, color: rgb(0.86, 0.87, 0.9) });
    f.drawEllipse({ x: cx, y: cy - pr * 0.5, xScale: 20, yScale: 12, color: rgb(0.86, 0.87, 0.9) });
  }
  const py = cy - pr - 8.5;

  // identitas
  let y = py - 10;
  const NAME_SIZE = 9;
  centered(f, bold, displayName(bold, p.name, NAME_SIZE, W - 2 * M), y, NAME_SIZE, INK);
  y -= 8.5; centered(f, reg, p.title, y, 5.4, GREY);
  y -= 9; centered(f, reg, p.klub, y, 5.8, INK);
  y -= 6.5; centered(f, reg, p.region, y, 4.8, LIGHT);

  // kaki: nomor anggota + QR
  hairline(f, 40);
  eyebrow(f, reg, "No. anggota", M, 30, 3.6);
  f.drawText(p.memberNo, { x: M, y: 19.5, size: 7.6, font: bold, color: INK });
  f.drawText(`Berlaku s.d. ${p.validUntil}`, { x: M, y: 11.5, size: 4.2, font: reg, color: LIGHT });
  const qs = 24;
  f.drawImage(qr, { x: W - M - qs, y: 11, width: qs, height: qs });
  miniFlag(f, M, 3.2, 6.5);
  f.drawRectangle({ x: M + 9.5, y: 5.9, width: 12, height: 1.1, color: ORANGE });

  // ---------- BELAKANG ----------
  const b = pdf.addPage([W, H]);
  b.drawRectangle({ x: 0, y: 0, width: W, height: H, color: WHITE });
  sweep(b, true);
  const w2 = drawWordmark(b, M, H - M - 8, 8);
  const tag = fitText(reg, `${CARD_FULL_NAME} · ${kindLabel}`, 4.2, W - 2 * M - w2 - 8);
  b.drawText(tag.text, { x: W - M - reg.widthOfTextAtSize(tag.text, tag.size), y: H - M - 6, size: tag.size, font: reg, color: LIGHT });
  void w2;
  hairline(b, H - M - 14);

  // Daftar data: dua kolom untuk nilai pendek, satu kolom untuk nilai panjang
  const rows: [string, string][] = [["No. anggota", p.memberNo], ["Keanggotaan", kindLabel], ["Nama", p.name], ...p.details, ["Klub", p.klub], ["Wilayah", p.region]].filter(([, v]) => Boolean(v)) as [string, string][];
  const half = (W - 2 * M - 6) / 2, full = W - 2 * M;
  const isShort = (v: string) => reg.widthOfTextAtSize(v, 5.9) <= half;
  let yy = H - M - 26, i = 0;
  const cell = (k: string, v: string, x: number, maxW: number) => {
    eyebrow(b, reg, k, x, yy, 3.5);
    const fv = fitText(reg, v, 5.9, maxW);
    b.drawText(fv.text, { x, y: yy - 7.5, size: fv.size, font: reg, color: INK });
  };
  while (i < rows.length && yy > 78) {
    const [k, v] = rows[i];
    if (isShort(v) && i + 1 < rows.length && isShort(rows[i + 1][1])) { cell(k, v, M, half); cell(rows[i + 1][0], rows[i + 1][1], M + half + 6, half); i += 2; }
    else { cell(k, v, M, full); i += 1; }
    hairline(b, yy - 11.5);
    yy -= 17;
  }

  const qb = 40;
  b.drawImage(qr, { x: M, y: 24, width: qb, height: qb });
  const tx = M + qb + 7;
  eyebrow(b, reg, "Verifikasi", tx, 58, 3.5);
  b.drawText("Pindai untuk memastikan", { x: tx, y: 50, size: 4.6, font: reg, color: GREY });
  b.drawText(`keaslian ${CARD_NAME}.`, { x: tx, y: 44, size: 4.6, font: reg, color: GREY });
  b.drawText(p.verifyUrl.replace(/^https?:\/\//, ""), { x: tx, y: 35, size: 3.9, font: reg, color: INK });
  b.drawText("Pengurus Provinsi FONI DKI Jakarta", { x: tx, y: 26, size: 3.8, font: reg, color: LIGHT });

  hairline(b, 17);
  b.drawText(`${CARD_NAME} (${CARD_FULL_NAME}) diterbitkan FONI DKI Jakarta dan tidak dapat dipindahtangankan.`, { x: M, y: 11, size: 3.3, font: reg, color: LIGHT });
  b.drawText("Bila ditemukan, hubungi pengurus melalui fonijakarta.web.id", { x: M, y: 6.5, size: 3.3, font: reg, color: LIGHT });
  miniFlag(b, W - M - 6.5, 3.2, 6.5);

  return pdf.save({ useObjectStreams: true });
}

export const pdfResponse = (bytes: Uint8Array, filename: string) =>
  new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "private, no-store" } });

export const safeFilename = (s: string) => s.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60);

/* ---------- Pembentuk data kartu dari baris database ---------- */
export type AthleteCardRow = { id: string; member_no: string | null; iof_id?: string | null; name: string; gender: string; class: string; photo: string | null; status: string; klub_name: string; region: string;
  birth_date: string | null; birth_place: string | null; si_card: string | null; joined_at: string | null };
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
