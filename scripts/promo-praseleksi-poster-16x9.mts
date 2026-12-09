/**
 * Poster mendatar 16:9 (1600 × 900 px): Pra Seleksi I – Road to FORNAS IX 2027 (Labyrinth-O).
 * Gaya sama dengan poster A4: latar putih, tipografi tegas, garis tipis, foto natural tanpa lapisan.
 * Cocok untuk gambar event di situs, slide presentasi, dan layar.
 * Keluaran: assets/promo/praseleksi-fornas/poster-16x9.png + poster-16x9.jpg
 * Jalankan: npx tsx scripts/promo-praseleksi-poster-16x9.mts
 */
import sharp from "sharp";
import { writeFileSync, mkdirSync, statSync } from "node:fs";
import { logoRow } from "./praseleksi-logos.mjs";

const OUT = "assets/promo/praseleksi-fornas";
mkdirSync(OUT, { recursive: true });

const W = 1600, H = 900, M = 64, PANEL = 920; // panel teks kiri; foto di kanan
const NAVY = "#080859", ORANGE = "#faae47", ACCENT = "#bf4800", INK = "#141414", GREY = "#6b6b6b", RULE = "#d9d9d9";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const label = (x: number, y: number, s: string, fill = GREY) => t(x, y, 13, fill, s.toUpperCase(), 700, 'letter-spacing="2.5"');
const hr = (y: number, x1 = M, x2 = PANEL - M) => `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="1.2" fill="${RULE}"/>`;
const vr = (x: number, y: number, h: number) => `<rect x="${x}" y="${y}" width="1.2" height="${h}" fill="${RULE}"/>`;

const photo = `data:image/jpeg;base64,${(await sharp("assets/promo/praseleksi-fornas/bg-labyrinth.jpg")
  .resize(Math.round((W - PANEL) * 1.5), Math.round(H * 1.5), { fit: "cover", position: "centre" }).sharpen().jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;

const C2 = 480; // kolom kedua
const cell = (x: number, y: number, lab: string, main: string, sub?: string, size = 28) =>
  `${label(x, y, lab)}${t(x, y + 38, size, INK, main, 700, 'letter-spacing="-0.4"')}${sub ? t(x, y + 66, 17, GREY, sub, 500) : ""}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#fff"/>
  <image href="${photo}" x="${PANEL}" y="0" width="${W - PANEL}" height="${H}" preserveAspectRatio="xMidYMid slice"/>

  ${logoRow(PANEL / 2, 34, 52, 44, 168)}
  ${hr(112)}
  ${t(M, 152, 17, ACCENT, "PRA SELEKSI I", 800, 'letter-spacing="3"')}
  ${t(PANEL - M, 152, 17, INK, "ROAD TO FORNAS IX 2027", 700, 'text-anchor="end" letter-spacing="3"')}
  ${t(M - 4, 272, 124, NAVY, "Labyrinth-O", 800, 'letter-spacing="-4.5"')}
  ${t(M, 318, 21, INK, "Langkah pertama menuju FORNAS IX 2027 di Sulawesi Tengah,", 500)}
  ${t(M, 346, 21, GREY, "29 Agustus – 5 September 2027.", 500)}

  ${hr(384)}
  ${cell(M, 420, "Tanggal", "Minggu, 13 Desember 2026")}${cell(C2, 420, "Waktu", "06.00 WIB s.d. selesai")}
  ${vr(C2 - 22, 404, 70)}
  ${hr(494)}
  ${cell(M, 530, "Lokasi", "Diumumkan Kamis, 10 Desember 2026", "Pukul 20.00 WIB via akun resmi FONI DKI & Pengcab · GOR Ciracas tidak digunakan")}
  ${hr(620)}
  ${cell(M, 656, "Fasilitas", "1× makan · Sertifikat terbaik 1–3", "Untuk peserta terbaik di masing-masing kelas", 22)}
  ${cell(C2, 656, "Perlengkapan", "Kompas (jika ada) · Botol minum", "Dresscode pakaian olahraga & bersepatu", 22)}
  ${vr(C2 - 22, 640, 86)}

  <rect x="0" y="760" width="${PANEL}" height="140" fill="${ORANGE}"/>
  ${t(M, 802, 23, NAVY, "Klub/komunitas wajib terdaftar di FONI DKI Jakarta.", 800, 'letter-spacing="-0.3"')}
  ${t(M, 830, 15.5, NAVY, "Belum terdaftar? Hubungi Pengurus Cabang di wilayahmu.", 500)}
  ${t(M, 868, 15, NAVY, "Info: Humas FONI DKI Jakarta · +62 812-3456-7890 (Ferry) · +62 896-0292-1403 (Yuniar)", 600)}
  ${t(PANEL - M, 830, 15, NAVY, "fonijakarta.web.id", 800, 'text-anchor="end"')}
</svg>`;

const raw = await sharp(Buffer.from(svg), { density: 216 }).resize(W, H).png().toBuffer();
const png = `${OUT}/poster-16x9.png`, jpg = `${OUT}/poster-16x9.jpg`;
writeFileSync(png, await sharp(raw).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toBuffer());
writeFileSync(jpg, await sharp(raw).flatten({ background: "#fff" }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer());
for (const f of [png, jpg]) console.log(f.padEnd(46), `${Math.round(statSync(f).size / 1024)} KB`);
