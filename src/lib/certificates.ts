import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import QRCode from "qrcode";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument, StandardFonts, TextRenderingMode, beginText, degrees, endText, moveText, popGraphicsState, pushGraphicsState, rgb,
  setCharacterSpacing, setFontAndSize, setTextRenderingMode, showText, type PDFEmbeddedPage, type PDFFont, type PDFImage, type PDFPage, type RGB,
} from "pdf-lib";
import { SITE_URL } from "@/lib/site";
import { topoLines } from "@/lib/topo";
import { certResultTime, certTexts, isWinnerCert, type CertTexts } from "@/lib/certTexts";

/**
 * Sertifikat event (migrasi 6000): A4 landscape, satu peserta per halaman.
 * Dua jenis: Penghargaan (juara) dan Keikutsertaan (peserta hadir). QR berisi tautan verifikasi publik /sertifikat/<kode>.
 *
 * Tata letak editorial asimetris dengan identitas FONI DKI: panel navy kiri (logo putih, kontur peta penuh, peringkat besar)
 * dibatasi garis vertikal navy solid; area kanan berisi tipografi rata kiri (Russo One untuk nama), baris data,
 * penanda tangan & QR. Panel dirender sekali sebagai gambar (pdf-lib tidak punya gradien); semua teks tetap vektor.
 */
export type CertEvent = { title: string; when: string; location: string | null; top: number; /** certificate_mode (migrasi 8000). */ mode: string; texts: CertTexts };
export type CertPerson = { code: string; name: string; origin: string | null; class: string | null; rank: number | null; /** Waktu tempuh (sudah disaring certResultTime); null = kolom WAKTU tidak tampil. */ time?: string | null;
  /** Jenis dari register (migrasi 8100); bila kosong dihitung dari mode & peringkat. */ winner?: boolean };
export type CertSignerImage = { name: string; title: string; image: { bytes: Uint8Array; png: boolean } | null };

const NAVY = rgb(8 / 255, 8 / 255, 89 / 255);
const ORANGE = rgb(250 / 255, 174 / 255, 71 / 255), ORANGE_TEXT = rgb(0.82, 0.48, 0.05);
const INK = rgb(0.07, 0.09, 0.17), SLATE = rgb(0.36, 0.4, 0.49), FAINT = rgb(0.6, 0.63, 0.7), LINE = rgb(0.87, 0.89, 0.93);
const WHITE = rgb(1, 1, 1);
const W = 841.89, H = 595.28;
const PANEL = 212;               // lebar panel navy (termasuk garis navy solid di tepi kanan)
const X0 = PANEL + 56;           // tepi kiri area konten
const CW = W - X0 - 58;          // lebar area konten
const LOGO_H = 42;

const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
  .replace(/[^ -ÿ–—‘’“”•…]/g, "?").replace(/ {2,}/g, " ").trim();

function fit(font: PDFFont, text: string, size: number, max: number, min = 7.5, spacing = 0) {
  const t = safe(text);
  const width = (s: number) => font.widthOfTextAtSize(t, s) + spacing * Math.max(t.length - 1, 0);
  let s = size;
  while (s > min && width(s) > max) s -= 0.5;
  return { text: t, size: s, width: width(s) };
}
type Txt = { font: PDFFont; size: number; color?: RGB; spacing?: number; max?: number; min?: number; opacity?: number; fill?: PDFEmbeddedPage };
/** Gambar teks; align kiri/tengah/kanan terhadap x. Mengembalikan lebar. */
function text(page: PDFPage, str: string, x: number, y: number, o: Txt, align: "left" | "center" | "right" = "left") {
  const f = fit(o.font, str, o.size, o.max ?? 10_000, o.min, o.spacing ?? 0);
  const left = align === "left" ? x : align === "center" ? x - f.width / 2 : x - f.width;
  if (o.fill) {
    // Isi huruf dengan pola emboss: bentuk huruf dipakai sebagai clipping path, lalu pola digambar di dalamnya.
    const key = page.node.newFontDictionary(o.font.name, o.font.ref);
    page.pushOperators(pushGraphicsState(), beginText(), setFontAndSize(key, f.size), setCharacterSpacing(o.spacing ?? 0),
      setTextRenderingMode(TextRenderingMode.Clip), moveText(left, y), showText(o.font.encodeText(f.text)), endText());
    page.drawPage(o.fill, { x: left - 6, y: y - f.size * 0.4, width: o.fill.width, height: o.fill.height });
    page.pushOperators(popGraphicsState());
    return f.width;
  }
  if (o.spacing) page.pushOperators(setCharacterSpacing(o.spacing));
  page.drawText(f.text, { x: left, y, size: f.size, font: o.font, color: o.color ?? INK, opacity: o.opacity });
  if (o.spacing) page.pushOperators(setCharacterSpacing(0));
  return f.width;
}
/** Bungkus teks menjadi maks n baris (kecilkan huruf bila tetap tidak muat). */
function wrap(font: PDFFont, str: string, size: number, max: number, lines = 2, min = 12) {
  const words = safe(str).split(" ");
  for (let s = size; s >= min; s -= 0.5) {
    const out: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(next, s) <= max || !cur) cur = next;
      else { out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    if (out.length <= lines && out.every((l) => font.widthOfTextAtSize(l, s) <= max)) return { lines: out, size: s };
  }
  return { lines: clampLines(font, str, min, max, lines), size: min };
}

/** Pecah teks ke maks `lines` baris pada ukuran tetap; kata yang terlalu panjang dipotong, sisa teks diakhiri "…". Selalu muat. */
function clampLines(font: PDFFont, str: string, size: number, max: number, lines: number): string[] {
  const w = (t: string) => font.widthOfTextAtSize(t, size);
  const tokens: string[] = [];
  for (const word of safe(str).split(" ").filter(Boolean)) {
    let rest = word;
    while (w(rest) > max && rest.length > 1) {
      let k = rest.length - 1;
      while (k > 1 && w(rest.slice(0, k)) > max) k--;
      tokens.push(rest.slice(0, k)); rest = rest.slice(k);
    }
    tokens.push(rest);
  }
  const out: string[] = [];
  let cur = "";
  for (const t of tokens) {
    const next = cur ? `${cur} ${t}` : t;
    if (w(next) <= max) cur = next; else { out.push(cur); cur = t; }
  }
  if (cur) out.push(cur);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = `${kept[lines - 1]}…`;
  while (last.length > 1 && w(last) > max) last = `${last.slice(0, -2).trimEnd()}…`;
  kept[lines - 1] = last;
  return kept;
}

const SCALE = 3;

let panelCache: Buffer | null = null;
/** Panel kiri: navy bergradasi + pendar + kontur peta + garis tepi navy solid (JPEG, dibuat sekali per proses). */
async function panelJpeg() {
  if (panelCache) return panelCache;
  const w = PANEL, h = H, sw = 5;
  // Minimalis: dua bukit di sudut (kanan atas & kiri bawah), garis jarang dan samar; tengah panel dibiarkan lega.
  const lines = topoLines(w, h, [
    { x: w * 1.05, y: h * 0.05, r: 150, rings: 7, seed: 5 },
    { x: w * -0.05, y: h * 1.02, r: 170, rings: 7, seed: 11 },
  ], { levels: 7, indexEvery: 4 });
  const paths = lines.map((l) => `<path d="${l.d}" fill="none" stroke="#ffffff" stroke-opacity="${l.index ? 0.18 : 0.1}" stroke-width="${l.index ? 0.9 : 0.55}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * SCALE}" height="${h * SCALE}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="navy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#11117d"/><stop offset="0.55" stop-color="#080859"/><stop offset="1" stop-color="#04043a"/></linearGradient>
    <radialGradient id="glow" cx="0.9" cy="0.08" r="0.75"><stop offset="0" stop-color="#3a3ab8" stop-opacity="0.5"/><stop offset="1" stop-color="#3a3ab8" stop-opacity="0"/></radialGradient>
    <radialGradient id="warm" cx="0.05" cy="0.95" r="0.6"><stop offset="0" stop-color="#faae47" stop-opacity="0.12"/><stop offset="1" stop-color="#faae47" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#navy)"/>
  <rect width="${w}" height="${h}" fill="url(#glow)"/>
  <rect width="${w}" height="${h}" fill="url(#warm)"/>
  ${paths}
  <rect x="${w - sw}" y="0" width="${sw}" height="${h}" fill="#080859"/>
</svg>`;
  panelCache = await sharp(Buffer.from(svg)).jpeg({ quality: 86, chromaSubsampling: "4:4:4" }).toBuffer();
  return panelCache;
}

let logoCache: Buffer | null = null;
/** Logo FONI untuk panel navy: siluet logo diisi pola emboss yang sama dengan area putih. hPt = tinggi tampil (pt). */
async function logoEmbossPng(hPt: number) {
  if (!logoCache) {
    const src = await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"));
    const shape = await sharp(src).trim().resize({ height: 300, withoutEnlargement: true }).ensureAlpha().png().toBuffer();
    const { width = 1, height = 1 } = await sharp(shape).metadata();
    const k = height / hPt, vw = width / k;   // viewBox dalam pt agar skala pola sama dengan di halaman
    const waves = guilloche(vw, hPt);
    const o = 0.35;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${vw} ${hPt}">
  <rect width="${vw}" height="${hPt}" fill="${PAPER}"/>
  <g fill="none" stroke-width="0.45">
    <g transform="translate(${o} ${o})" stroke="#d6dbeb" stroke-opacity="0.55">${waves.map((d) => `<path d="${d}"/>`).join("")}</g>
    <g transform="translate(${-o} ${-o})" stroke="#ffffff">${waves.map((d) => `<path d="${d}"/>`).join("")}</g>
  </g>
</svg>`;
    logoCache = await sharp(Buffer.from(svg)).composite([{ input: shape, blend: "dest-in" }]).png({ compressionLevel: 9 }).toBuffer();
  }
  return logoCache;
}
let russoCache: Buffer | null = null;
const russoOne = async () => (russoCache ??= await readFile(path.join(process.cwd(), "public/fonts/RussoOne-Regular.ttf")));

/**
 * Pola guilloche tipis bergaya emboss untuk area putih: dua keluarga gelombang sinus yang saling menyilang
 * (seperti kertas sertifikat/uang). Tiap garis digambar dua kali — bayangan abu kebiruan bergeser ke kanan-bawah
 * dan sorotan putih ke kiri-atas — di atas dasar putih keabuan, sehingga tampak timbul. Dibuat sebagai halaman
 * vektor lalu disematkan sekali (Form XObject) dan dipakai ulang di semua halaman.
 */
function guilloche(pw: number, ph: number) {
  const waves: string[] = [];
  const step = 7.4, gap = 12, amp = 7, len = 74;
  for (const dir of [1, -1]) {
    for (let k = -2; k * gap < ph + 2 * gap; k++) {
      const pts: string[] = [];
      for (let x = -4; x <= pw + 4; x += step) {
        const y = k * gap + dir * amp * Math.sin((x / len) * 2 * Math.PI + k * 0.38);
        pts.push(`${pts.length ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      waves.push(pts.join(" "));
    }
  }
  return waves;
}
const PAPER = "#fafbfc", PAPER_RGB = rgb(0.98, 0.984, 0.988);
async function embossPattern(doc: PDFDocument): Promise<PDFEmbeddedPage> {
  const pw = W - PANEL, ph = H;
  const tmp = await PDFDocument.create();
  const pg = tmp.addPage([pw, ph]);
  pg.drawRectangle({ x: 0, y: 0, width: pw, height: ph, color: PAPER_RGB });
  const waves = guilloche(pw, ph);
  const SHADOW = rgb(0.84, 0.86, 0.92), o = 0.35;
  for (const d of waves) pg.drawSvgPath(d, { x: o, y: ph - o, borderColor: SHADOW, borderWidth: 0.45, borderOpacity: 0.55 });
  for (const d of waves) pg.drawSvgPath(d, { x: -o, y: ph + o, borderColor: WHITE, borderWidth: 0.45 });
  const [embedded] = await doc.embedPdf(await tmp.save());
  return embedded;
}

/** Bendera pos kontrol kecil (putih-oranye diagonal). (x, y) = pojok kiri-bawah. */
function controlFlag(page: PDFPage, x: number, y: number, s: number) {
  page.drawRectangle({ x, y, width: s, height: s, color: WHITE });
  page.drawSvgPath(`M 0 ${s} L ${s} 0 L ${s} ${s} Z`, { x, y: y + s, color: ORANGE });
  page.drawRectangle({ x, y, width: s, height: s, borderColor: NAVY, borderWidth: 0.7 });
}

export const certLabel = (p: Pick<CertPerson, "rank" | "winner">, ev: Pick<CertEvent, "top" | "mode" | "texts">) =>
  ((p.winner ?? isWinnerCert(ev.mode, ev.top, p.rank)) ? `${ev.texts.winner.label} ${p.rank}` : ev.texts.participant.label);

export async function buildCertificatesPdf(ev: CertEvent, people: CertPerson[], signers: CertSignerImage[], stamp: Uint8Array | null = null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(safe(`Sertifikat ${ev.title}`));
  doc.setAuthor("FONI Pengprov DKI Jakarta");
  doc.registerFontkit(fontkit);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const display = await doc.embedFont(await russoOne(), { subset: true });
  const [logo, panel, pattern] = await Promise.all([
    logoEmbossPng(LOGO_H).then((b) => doc.embedPng(b)), panelJpeg().then((b) => doc.embedJpg(b)), embossPattern(doc),
  ]);
  const sigImgs: (PDFImage | null)[] = [];
  for (const s of signers.slice(0, 2)) {
    if (!s.image) { sigImgs.push(null); continue; }
    try {
      // Normalisasi (putar EXIF, batasi ukuran) agar PDF tetap kecil.
      const png = await sharp(Buffer.from(s.image.bytes)).rotate().resize({ height: 160, withoutEnlargement: true }).png().toBuffer();
      sigImgs.push(await doc.embedPng(png));
    } catch { sigImgs.push(null); }
  }

  // Stempel (opsional): dibubuhkan sedikit miring di atas penanda tangan pertama.
  let stampImg: PDFImage | null = null;
  if (stamp) {
    // Palet terbatas: stempel satu warna, cukup 48 warna -> PDF tetap kecil.
    try { stampImg = await doc.embedPng(await sharp(Buffer.from(stamp)).resize({ height: 180, width: 420, fit: "inside", withoutEnlargement: true }).png({ palette: true, colors: 48, compressionLevel: 9 }).toBuffer()); } catch { stampImg = null; }
  }

  for (const p of people) {
    const page = doc.addPage([W, H]);
    const winner = p.winner ?? isWinnerCert(ev.mode, ev.top, p.rank);
    const T = ev.texts, wLabel = T.winner.label, pLabel = T.participant.label;
    const cls = p.class ? ` Kelas ${p.class}` : "";
    page.drawPage(pattern, { x: PANEL, y: 0, width: W - PANEL, height: H });

    // ── Panel kiri ────────────────────────────────────────────────
    page.drawImage(panel, { x: 0, y: 0, width: PANEL, height: H });
    const lh = LOGO_H, lw = (logo.width / logo.height) * lh;
    page.drawImage(logo, { x: 34, y: H - 44 - lh, width: lw, height: lh });
    const px = 34, pmax = PANEL - 64;
    if (winner) {
      text(page, wLabel.toUpperCase(), px, 214, { font: bold, size: 10, color: ORANGE, spacing: 4, max: pmax });
      text(page, String(p.rank), px - 7, 96, { font: display, size: 128, fill: pattern });
      if (p.class) text(page, `KELAS ${p.class}`, px, 72, { font: bold, size: 10, color: WHITE, spacing: 2.5, opacity: 0.85, max: pmax });
    } else {
      text(page, "STATUS", px, 150, { font: bold, size: 10, color: ORANGE, spacing: 4 });
      text(page, pLabel.toUpperCase(), px, 116, { font: display, size: 27, spacing: 1, max: pmax, min: 14, fill: pattern });
      if (p.class) text(page, `KELAS ${p.class}`, px, 94, { font: bold, size: 10, color: WHITE, spacing: 2.5, opacity: 0.85, max: pmax });
    }
    page.drawLine({ start: { x: px, y: 54 }, end: { x: PANEL - 34, y: 54 }, thickness: 0.5, color: WHITE, opacity: 0.25 });
    text(page, "FONI PENGPROV DKI JAKARTA", px, 40, { font: bold, size: 6.5, color: WHITE, spacing: 1.6, opacity: 0.6 });

    // ── Area konten ───────────────────────────────────────────────
    controlFlag(page, W - 58 - 14, H - 66, 14);
    text(page, `No. ${p.code}`, W - 58 - 24, H - 62, { font: bold, size: 7.5, color: FAINT, spacing: 0.8 }, "right");
    text(page, (winner ? T.winner.heading : T.participant.heading).toUpperCase(), X0, H - 63.5, { font: bold, size: 9.5, color: ORANGE_TEXT, spacing: 3, max: CW - 120 });
    text(page, "Diberikan kepada", X0, H - 118, { font: reg, size: 11.5, color: SLATE });

    // Nama: satu baris (44→30pt); bila tetap panjang dipecah 2 baris dan isi di bawahnya ikut turun.
    const one = wrap(display, p.name, 44, CW, 1, 30);
    const nm = one.size >= 30 && display.widthOfTextAtSize(one.lines[0], one.size) <= CW ? one : wrap(display, p.name, 32, CW, 2, 18);
    nm.lines.forEach((l, i) => page.drawText(l, { x: X0 - 1.5, y: H - 166 - i * (nm.size + 4), size: nm.size, font: display, color: NAVY }));
    let y = H - 166 - (nm.lines.length - 1) * (nm.size + 4);
    if (p.origin) text(page, p.origin.toUpperCase(), X0, y - 24, { font: bold, size: 9, color: SLATE, spacing: 1.6, max: CW });
    y -= 48;
    page.drawLine({ start: { x: X0, y }, end: { x: X0 + CW, y }, thickness: 0.6, color: LINE });

    // Kalimat penghargaan (rata kiri, bagian tengah tebal).
    const parts: [string, PDFFont, RGB][] = winner
      ? [[`${T.winner.sentence} `, reg, INK], [`${wLabel} ${p.rank}${cls}`, bold, NAVY], [" dalam", reg, INK]]
      : [[`${T.participant.sentence} `, reg, INK], [`${pLabel}${cls}`, bold, NAVY], [" dalam", reg, INK]];
    let x = X0;
    y -= 32;
    for (const [t, f, c] of parts) {
      const st = `${t.startsWith(" ") ? " " : ""}${safe(t)}${t.endsWith(" ") ? " " : ""}`;
      page.drawText(st, { x, y, size: 12.5, font: f, color: c });
      x += f.widthOfTextAtSize(st, 12.5);
    }
    const title = wrap(bold, ev.title, 22, CW, 2, 12);
    y -= 30;
    title.lines.forEach((l, i) => page.drawText(l, { x: X0, y: y - i * (title.size + 5), size: title.size, font: bold, color: INK }));

    // Baris data: tanggal · lokasi · hasil/kelas · waktu (bila ada hasil).
    const metaY = y - (title.lines.length - 1) * (title.size + 5) - 40;
    const result: [string, string] = [winner ? "HASIL" : "KELAS", winner ? `${wLabel} ${p.rank}${cls}` : p.class || "-"];
    const loc = ev.location || "-";
    // Lokasi tetap di kolomnya bila muat ≤ 2 baris pada ukuran normal; bila lebih panjang (alamat lengkap),
    // pindah ke baris sendiri selebar area isi agar tidak menimpa kolom lain.
    const locColW = (p.time ? 0.33 : 0.44) * CW - 20;
    const inline = clampLines(bold, loc, 10.5, locColW, 99).length <= 2;
    const cols: [string, string][] = inline ? [["TANGGAL", ev.when || "-"], ["LOKASI", loc], result] : [["TANGGAL", ev.when || "-"], result];
    if (p.time) cols.push(["WAKTU", p.time]);
    const colW = inline
      ? (p.time ? [CW * 0.25, CW * 0.33, CW * 0.26, CW * 0.16] : [CW * 0.32, CW * 0.44, CW * 0.24])
      : (p.time ? [CW * 0.3, CW * 0.45, CW * 0.25] : [CW * 0.4, CW * 0.6]);
    const vals = cols.map(([, v], i) => wrap(bold, v, 10.5, colW[i] - 20, 2, 8));
    const extra = (Math.max(...vals.map((w) => w.lines.length)) - 1) * 13;
    let cx = X0;
    cols.forEach(([k], i) => {
      if (i) page.drawLine({ start: { x: cx - 12, y: metaY - 22 - extra }, end: { x: cx - 12, y: metaY + 8 }, thickness: 0.6, color: LINE });
      text(page, k, cx, metaY, { font: bold, size: 7, color: ORANGE_TEXT, spacing: 1.8 });
      vals[i].lines.forEach((l, j) => page.drawText(l, { x: cx, y: metaY - 16 - j * 13, size: vals[i].size, font: bold, color: INK }));
      cx += colW[i];
    });
    if (!inline) {
      const ly = metaY - 40 - extra;
      const lv = wrap(bold, loc, 10.5, CW - 20, 2, 8);
      text(page, "LOKASI", X0, ly, { font: bold, size: 7, color: ORANGE_TEXT, spacing: 1.8 });
      lv.lines.forEach((l, j) => page.drawText(l, { x: X0, y: ly - 16 - j * 13, size: lv.size, font: bold, color: INK }));
    }

    // Penanda tangan (kolom kiri) + QR (kanan) pada garis dasar yang sama.
    const base = 108, sigW = 170;
    signers.slice(0, 2).forEach((s, i) => {
      const sx = X0 + i * 200;
      const img = sigImgs[i];
      if (i === 0 && stampImg) {
        // Di atas garis, agak ke kanan tanda tangan; tidak menutupi nama/jabatan.
        const ratio = stampImg.width / stampImg.height;
        let sh = 54, sw = sh * ratio;
        if (sw > 120) { sw = 120; sh = sw / ratio; }
        page.drawImage(stampImg, { x: sx + 22, y: base + 2, width: sw, height: sh, rotate: degrees(5), opacity: 0.82 });
      }
      if (img) {
        const ratio = img.width / img.height;
        let ih = 52, iw = ratio * ih;
        if (iw > 150) { iw = 150; ih = iw / ratio; }
        page.drawImage(img, { x: sx, y: base + 3, width: iw, height: ih });
      }
      page.drawLine({ start: { x: sx, y: base }, end: { x: sx + sigW, y: base }, thickness: 0.7, color: NAVY });
      text(page, s.name || " ", sx, base - 16, { font: bold, size: 11, color: INK, max: sigW + 5, min: 8 });
      text(page, s.title || " ", sx, base - 29, { font: reg, size: 8.5, color: SLATE, max: sigW + 5, min: 7 });
    });

    const url = `${SITE_URL}/sertifikat/${p.code}`;
    const qr = await doc.embedPng(await QRCode.toBuffer(url, { margin: 0, width: 220, errorCorrectionLevel: "M", color: { dark: "#080859", light: "#ffffff" } }));
    const qs = 58, qx = W - 58 - qs;
    page.drawImage(qr, { x: qx, y: base - 29, width: qs, height: qs });
    text(page, "VERIFIKASI", qx + qs / 2, base - 42, { font: bold, size: 6.5, color: FAINT, spacing: 1.6 }, "center");

    // Kaki
    page.drawLine({ start: { x: X0, y: 52 }, end: { x: X0 + CW, y: 52 }, thickness: 0.6, color: LINE });
    text(page, safe(url.replace(/^https?:\/\//, "")), X0, 38, { font: reg, size: 7.5, color: FAINT });
    text(page, "Federasi Orienteering Nasional Indonesia · DKI Jakarta", X0 + CW, 38, { font: reg, size: 7.5, color: FAINT }, "right");
  }
  return doc.save();
}

export const certFileName = (title: string, who: string) =>
  `sertifikat-${`${title}-${who}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "peserta"}.pdf`;

/** Siapkan data event + gambar tanda tangan dari baris events (kolom migrasi 6000). */
export async function certEventFrom(e: { title: string; date: string | null; starts_at: string | null; location: string | null; certificate_top?: number | null; certificate_mode?: string | null; cert_texts?: unknown; cert_signers?: { name: string; title: string; signature: string | null }[] | null; cert_default_signer?: boolean | null; cert_stamp?: boolean | null }) {
  const { loadSignatureImage } = await import("@/lib/certSigners");
  // Tanda tangan Ketua Umum & stempel dari Pengaturan sertifikat (migrasi 8000): penanda tangan pertama, event mengisi yang kedua.
  const defaults = e.cert_default_signer || e.cert_stamp ? await (await import("@/lib/certAssets")).getCertDefaults() : null;
  const list = [...(e.cert_default_signer && defaults?.signer.name ? [defaults.signer] : []), ...(e.cert_signers ?? [])].slice(0, 2);
  const signers: CertSignerImage[] = [];
  for (const s of list) signers.push({ name: s.name, title: s.title, image: await loadSignatureImage(s.signature) });
  const stamp = e.cert_stamp && defaults?.stamp ? (await loadSignatureImage(defaults.stamp))?.bytes ?? null : null;
  return { ev: { title: e.title, when: e.date ?? e.starts_at ?? "", location: e.location, top: e.certificate_top ?? 3, mode: e.certificate_mode ?? "attendees", texts: certTexts(e.cert_texts) } as CertEvent, signers, stamp };
}

/** Baris register sertifikat (migrasi 8100): isi sertifikat yang dibekukan saat terbit. */
export type CertRegistryRow = {
  code: string; event_id: string | null; participant_id: string | null; kind: "winner" | "participant";
  name: string; origin: string | null; class: string | null; rank: number | null; result_time: string | null;
  event_title: string; event_date: string | null; event_location: string | null;
  status: "valid" | "revoked"; revoked_at: string | null; revoked_reason: string | null; replaced_by: string | null;
  issued_at: string; issued_by_email: string | null;
};

/** Register → data PDF (isi persis seperti saat terbit). */
export const personFromRegistry = (r: CertRegistryRow): CertPerson => ({
  code: r.code, name: r.name, origin: r.origin, class: r.class, rank: r.rank, winner: r.kind === "winner",
  time: certResultTime(null, r.result_time),
});

/** Catat unduhan sertifikat (abaikan bila gagal, mis. migrasi 8100 belum dijalankan). */
export async function logCertDownload(supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<unknown> }, eventId: string, codes: string[], via: "pengelola" | "klub") {
  try { await supabase.rpc("log_certificate_download", { p_event_id: eventId, p_codes: codes.slice(0, 1000), p_via: via }); } catch { /* abaikan */ }
}
