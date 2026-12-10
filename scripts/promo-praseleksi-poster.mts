/**
 * Poster/flyer A4: Pra Seleksi I – Road to FORNAS IX 2027 (Labyrinth-O).
 * Gaya editorial cetak: latar putih, tipografi tegas, grid bergaris tipis, foto natural tanpa lapisan.
 * Keluaran: assets/promo/praseleksi-fornas/poster-a4.png (2480×3508, 300 dpi) + poster-a4.pdf (A4)
 * Jalankan: npx tsx scripts/promo-praseleksi-poster.mts
 */
import sharp from "sharp";
import { writeFileSync, mkdirSync, statSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { bluLogo, logoRow } from "./praseleksi-logos.mjs";

const OUT = "assets/promo/praseleksi-fornas";
mkdirSync(OUT, { recursive: true });

const W = 1240, H = 1754; // satuan desain (A4 @150 dpi); dirender 2× → 300 dpi
const M = 80; // margin
const NAVY = "#080859", ORANGE = "#faae47", ACCENT = "#bf4800", INK = "#141414", GREY = "#6b6b6b", RULE = "#d9d9d9";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const label = (x: number, y: number, s: string, fill = GREY) => t(x, y, 16, fill, s.toUpperCase(), 700, 'letter-spacing="3"');
const hr = (y: number, x1 = M, x2 = W - M, col = RULE, w = 1.5) => `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${w}" fill="${col}"/>`;
const vr = (x: number, y: number, h: number) => `<rect x="${x}" y="${y}" width="1.5" height="${h}" fill="${RULE}"/>`;

const PHOTO_Y = 560, PHOTO_H = 430;
const photo = `data:image/jpeg;base64,${(await sharp("assets/promo/praseleksi-fornas/bg-labyrinth.jpg")
  .resize(1600, Math.round((1600 * PHOTO_H) / W), { fit: "cover", position: "centre" }).sharpen().jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;

// ---------- Kepala: logo, baris label, judul ----------
const head = `${logoRow(W / 2, 46, 74, 64)}
  ${hr(160)}
  ${t(M, 222, 24, ACCENT, "PRA SELEKSI I", 800, 'letter-spacing="4"')}
  ${t(W - M, 222, 24, INK, "ROAD TO FORNAS IX 2027", 700, 'text-anchor="end" letter-spacing="4"')}
  ${t(M - 6, 396, 176, NAVY, "Labyrinth-O", 800, 'letter-spacing="-6"')}
  ${t(M, 462, 30, INK, "Langkah pertama menuju FORNAS IX 2027 di Sulawesi Tengah,", 500)}
  ${t(M, 502, 30, GREY, "29 Agustus – 5 September 2027.", 500)}`;

// ---------- Foto natural, selebar halaman ----------
const pic = `<image href="${photo}" x="0" y="${PHOTO_Y}" width="${W}" height="${PHOTO_H}" preserveAspectRatio="xMidYMid slice"/>`;

// ---------- Grid info (2 baris × 3 kolom) ----------
const COLS = [M, 456, 716];
const cell = (ci: number, y: number, lab: string, main: string, sub?: string, size = 36) =>
  `${label(COLS[ci], y, lab)}${t(COLS[ci], y + 50, size, INK, main, 700, 'letter-spacing="-0.5"')}${sub ? t(COLS[ci], y + 86, 22, GREY, sub, 500) : ""}`;
const R1 = 1042, R2 = 1192, R3 = 1340;
const grid = `${cell(0, R1, "Tanggal", "13 Desember 2026", "Minggu")}
  ${cell(1, R1, "Waktu", "06.00 WIB", "s.d. selesai")}
  ${cell(2, R1, "Lokasi", "Univ. Budi Luhur", "Petukangan Utara, Jaksel")}${bluLogo(W - M - 74, R1 - 16, 74)}
  ${vr(COLS[1] - 28, R1 - 18, 116)}${vr(COLS[2] - 28, R1 - 18, 116)}
  ${hr(R2 - 44)}
  ${cell(0, R2, "Jenis lomba", "Labyrinth-O", "Orienteering di dalam labirin")}
  ${cell(1, R2, "Fasilitas", "1× makan", "Untuk setiap peserta")}
  ${cell(2, R2, "Penghargaan", "Sertifikat terbaik 1, 2, 3", "Di masing-masing kelas", 32)}
  ${vr(COLS[1] - 28, R2 - 18, 116)}${vr(COLS[2] - 28, R2 - 18, 116)}
  ${hr(R3 - 40)}
  ${label(M, R3, "Perlengkapan")}${t(M + 200, R3 + 2, 24, INK, "Kompas (jika ada)  ·  Botol minum  ·  Pakaian olahraga  ·  Bersepatu", 600)}`;

// ---------- Pita syarat (oranye polos) ----------
const BAND_Y = 1380, BAND_H = 120;
const band = `<rect x="0" y="${BAND_Y}" width="${W}" height="${BAND_H}" fill="${ORANGE}"/>
  ${t(M, BAND_Y + 52, 32, NAVY, "Klub/komunitas wajib terdaftar di FONI DKI Jakarta.", 800, 'letter-spacing="-0.5"')}
  ${t(M, BAND_Y + 90, 22, NAVY, "Belum terdaftar atau belum punya klub? Isi formulir, lalu serahkan ke Pengurus Cabang di wilayahmu.", 500)}`;

// ---------- Contact person Pengcab ----------
const CP: [string, string, string][] = [
  ["Jakarta Barat", "Alif", "0851 6126 5742"], ["Jakarta Selatan", "Ranu", "0895 1740 7358"],
  ["Jakarta Timur", "Feri", "0812 8365 1917"], ["Jakarta Pusat", "Yohanes", "0878 8949 1658"],
];
const CW = (W - 2 * M) / 4, CY = 1546;
const contacts = `${label(M, CY, "Contact person Pengcab FONI")}
  ${CP.map(([wil, nama, hp], i) => { const x = M + i * CW; return `${i ? vr(x - 20, CY + 22, 90) : ""}
    ${t(x, CY + 50, 24, INK, wil, 700)}${t(x, CY + 82, 24, NAVY, hp, 600)}${t(x, CY + 108, 19, GREY, nama, 500)}`; }).join("")}`;

// ---------- Kaki ----------
const HUMAS = "+62 812-3456-7890 (Ferry)  ·  +62 896-0292-1403 (Yuniar)";
const foot = `${hr(H - 90)}
  ${label(M, H - 58, "Informasi", ACCENT)}${t(M + 140, H - 58, 20, INK, "Humas FONI DKI Jakarta", 700)}${t(M + 412, H - 58, 20, NAVY, HUMAS, 600)}
  ${t(M, H - 24, 18, GREY, "Bidang Organisasi & Bidang Kompetisi · FONI Pengprov DKI Jakarta", 500)}
  ${t(W - M, H - 24, 18, NAVY, "fonijakarta.web.id", 700, 'text-anchor="end"')}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#fff"/>${head}${pic}${grid}${band}${contacts}${foot}</svg>`;

const png = `${OUT}/poster-a4.png`;
const raw = await sharp(Buffer.from(svg), { density: 144 }).resize(2480, 3508).png().toBuffer();
// PNG berpalet (ringan, tampilan praktis sama); PDF memakai JPEG mutu tinggi agar kecil
writeFileSync(png, await sharp(raw).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).withMetadata({ density: 300 }).toBuffer());
const jpg = await sharp(raw).flatten({ background: "#ffffff" }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
const pdf = await PDFDocument.create();
pdf.setTitle("Pra Seleksi I – Road to FORNAS IX 2027"); pdf.setAuthor("FONI Pengprov DKI Jakarta");
const img = await pdf.embedJpg(jpg);
pdf.addPage([595.28, 841.89]).drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
writeFileSync(`${OUT}/poster-a4.pdf`, await pdf.save());
for (const f of [png, `${OUT}/poster-a4.pdf`]) console.log(f.padEnd(48), `${Math.round(statSync(f).size / 1024)} KB`);
