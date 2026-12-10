/**
 * 5 slide beranda 21:9 (2100 × 900 px) untuk Pra Seleksi I – Road to FORNAS IX 2027 (Labyrinth-O), Minggu 13 Desember 2026.
 * Aturan tampil di situs (HeroSlides): desktop 21:9, ponsel dipotong 4:3 dari tengah (x 450–1650),
 * ada zoom 5% dan tombol navigasi di bawah. Jadi semua teks & logo berada di x 470–1630, y 60–780.
 * Berkas JPEG ringan (target < 200 KB) untuk banner situs.
 * Keluaran: assets/promo/praseleksi-fornas/hero-21x9/slide-1..5.jpg
 * Jalankan: npx tsx scripts/promo-praseleksi-hero-21x9.mts
 */
import sharp from "sharp";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { topoLines } from "../src/lib/topo";
import { bluLogo, logoRow } from "./praseleksi-logos.mjs";

const SRC = "assets/promo/praseleksi-fornas";
const OUT = `${SRC}/hero-21x9`;
mkdirSync(OUT, { recursive: true });
rmSync(`${SRC}/hero-21x9.jpg`, { force: true });
rmSync(`${SRC}/.hero-21x9-mobile-preview.jpg`, { force: true });

const W = 2100, H = 900, CX = W / 2, L = 470, R = 1630; // L–R = area aman ponsel (dengan sedikit jarak)
const NAVY = "#080859", NAVY2 = "#12127a", ORANGE = "#faae47", MAGENTA = "#d6247f", WHITE = "#ffffff", SOFT = "#c9cbf0";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 600, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const c = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") => t(CX, y, size, fill, s, weight, `text-anchor="middle" ${extra}`);
const eyebrow = (y: number, s: string) => c(y, 25, ORANGE, s.toUpperCase(), 800, 'letter-spacing="6"');

/* Ikon garis 32×32 */
const ICON = {
  cal: `<rect x="3" y="6" width="26" height="23" rx="5"/><path d="M3 13 H29 M10 2 V8 M22 2 V8"/>`,
  clock: `<circle cx="16" cy="16" r="13"/><path d="M16 9 V16 L21 19"/>`,
  pin: `<path d="M16 30 C16 30 6 20 6 12.5 a10 10 0 0 1 20 0 C26 20 16 30 16 30 Z"/><circle cx="16" cy="12.5" r="3.6"/>`,
  food: `<path d="M8 3 V13 a4 4 0 0 0 8 0 V3 M12 3 V29 M23 29 V3 c-4 2-5 7-5 12 h5"/>`,
  trophy: `<path d="M9 4 H23 V12 a7 7 0 0 1-14 0 Z M9 7 H4 a5 5 0 0 0 5 6 M23 7 H28 a5 5 0 0 1-5 6 M16 19 V25 M10 29 H22 L21 25 H11 Z"/>`,
  compass: `<circle cx="16" cy="16" r="13"/><path d="M21 11 L18 18 L11 21 L14 14 Z"/>`,
  bottle: `<path d="M13 2 H19 V6 l2 4 V28 a2 2 0 0 1-2 2 H13 a2 2 0 0 1-2-2 V10 l2-4 Z M11 15 H21"/>`,
  shirt: `<path d="M11 3 L4 7 L7 13 L10 12 V29 H22 V12 L25 13 L28 7 L21 3 c-1 3-3 4-5 4 s-4-1-5-4 Z"/>`,
  shoe: `<path d="M3 22 V12 l7-2 c1 3 4 4 7 4 l10 3 a3 3 0 0 1 2 3 V22 Z M3 26 H29 M12 13 l2-2 M15 14 l2-2"/>`,
  qr: `<rect x="3" y="3" width="10" height="10" rx="1"/><rect x="19" y="3" width="10" height="10" rx="1"/><rect x="3" y="19" width="10" height="10" rx="1"/><path d="M19 19 H23 V23 M29 19 V29 H23 M19 26 V29"/>`,
  phone: `<path d="M7 3 H12 L14 10 L10.5 12.5 a17 17 0 0 0 9 9 L22 18 L29 20 V25 a3 3 0 0 1-3 3 A23 23 0 0 1 4 6 a3 3 0 0 1 3-3 Z"/>`,
  check: `<circle cx="16" cy="16" r="13"/><path d="M10 16.5 L14.5 21 L22.5 12"/>`,
  card: `<rect x="2" y="6" width="28" height="20" rx="3"/><path d="M2 12 H30 M7 20 H14"/>`,
};
const icon = (k: keyof typeof ICON, x: number, y: number, s = 1.25, col = ORANGE) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</g>`;

/* Latar navy + garis kontur + rute orienteering di sisi kiri/kanan (hanya terlihat di desktop) */
const course = (seed: number) => {
  const pts: [number, number][] = seed % 2
    ? [[150, 720], [300, 520], [210, 300], [380, 160]]
    : [[170, 180], [330, 380], [220, 600], [360, 760]];
  const right: [number, number][] = pts.map(([x, y]) => [W - x, H - y]);
  const draw = (p: [number, number][]) => {
    const [s, ...rest] = p;
    const tri = `<path d="M${s[0]} ${s[1] - 26} L${s[0] + 23} ${s[1] + 14} L${s[0] - 23} ${s[1] + 14} Z" fill="none" stroke="${MAGENTA}" stroke-width="4"/>`;
    const legs = p.slice(0, -1).map((a, i) => { const b = p[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); const k1 = 30 / d, k2 = (d - 30) / d;
      return `<path d="M${a[0] + dx * k1} ${a[1] + dy * k1} L${a[0] + dx * k2} ${a[1] + dy * k2}" stroke="${MAGENTA}" stroke-width="4" stroke-linecap="round"/>`; }).join("");
    const ctrls = rest.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="${MAGENTA}" stroke-width="4"/>${i === rest.length - 1 ? `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${MAGENTA}" stroke-width="4"/>` : ""}`).join("");
    return `<g opacity="0.55">${tri}${legs}${ctrls}</g>`;
  };
  return draw(pts) + draw(right);
};
const navyBg = (seed: number) => `
  <rect width="${W}" height="${H}" fill="${NAVY}"/>
  <radialGradient id="g${seed}" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="${NAVY2}"/><stop offset="1" stop-color="${NAVY}"/></radialGradient>
  <rect width="${W}" height="${H}" fill="url(#g${seed})"/>
  <g fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-linejoin="round">${topoLines(W, H, [{ x: 330, y: 450, r: 520, rings: 9, seed }, { x: 1800, y: 420, r: 520, rings: 9, seed: seed + 3 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.6 : 1.4}"/>`).join("")}</g>
  ${course(seed)}`;

const photo = `data:image/jpeg;base64,${(await sharp(`${SRC}/bg-labyrinth.jpg`)
  .resize(W, H, { fit: "cover", position: "centre" }).modulate({ saturation: 0.85 }).blur(2).jpeg({ quality: 80 }).toBuffer()).toString("base64")}`;
const photoBg = (op = 0.76) => `
  <image href="${photo}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="${NAVY}" fill-opacity="${op}"/>`;

/** Pelat putih berisi deret logo resmi (+ logo tuan rumah). */
const logoPlate = (y: number) => `<rect x="${CX - 400}" y="${y}" width="800" height="92" rx="46" fill="${WHITE}"/>
  ${logoRow(CX - 62, y + 20, 52, 40, 150)}
  <rect x="${CX + 270}" y="${y + 24}" width="2" height="44" fill="#d2d2d7"/>${bluLogo(CX + 300, y + 13, 66)}`;

/** Kartu putih transparan. */
const glass = (x: number, y: number, w: number, h: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="28" fill="#ffffff" fill-opacity="0.07" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2"/>`;
/** Kartu fitur: ikon dalam lingkaran oranye, judul, keterangan (maks 2 baris). */
const feature = (x: number, y: number, w: number, k: keyof typeof ICON, title: string, sub: string[]) => `${glass(x, y, w, 250)}
  <circle cx="${x + w / 2}" cy="${y + 66}" r="40" fill="${ORANGE}"/>${icon(k, x + w / 2 - 22, y + 44, 1.4, NAVY)}
  ${t(x + w / 2, y + 160, 34, WHITE, title, 700, 'text-anchor="middle"')}
  ${sub.map((s, i) => t(x + w / 2, y + 200 + i * 32, 24, SOFT, s, 500, 'text-anchor="middle"')).join("")}`;
const footer = (s = "fonijakarta.web.id") => c(762, 23, WHITE, s, 500, 'fill-opacity="0.6" letter-spacing="1"');

const svgOf = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;

// ---------- 1. Pembuka ----------
const s1 = svgOf(`${photoBg(0.74)}
  ${logoPlate(64)}
  ${eyebrow(236, "Pra Seleksi I  ·  Road to FORNAS IX 2027")}
  ${c(392, 160, WHITE, "Labyrinth-O", 800, 'letter-spacing="-5"')}
  <rect x="${CX - 60}" y="430" width="120" height="6" rx="3" fill="${ORANGE}"/>
  ${icon("cal", 600, 482)}${t(652, 518, 40, WHITE, "Minggu, 13 Desember 2026", 700)}
  ${icon("clock", 1195, 482)}${t(1247, 518, 40, WHITE, "06.00 WIB", 700)}
  ${icon("pin", 600, 572)}${t(652, 608, 40, WHITE, "Universitas Budi Luhur", 700)}${t(652, 650, 28, SOFT, "Petukangan Utara - Jakarta Selatan", 500)}
  ${c(752, 25, WHITE, "Langkah pertama menuju FORNAS IX 2027, Sulawesi Tengah", 500, 'fill-opacity="0.75"')}`);

// ---------- 2. Lokasi ----------
const s2 = svgOf(`${navyBg(3)}
  ${eyebrow(130, "Lokasi kegiatan")}
  ${c(226, 76, WHITE, "Sampai jumpa di Budi Luhur.", 800, 'letter-spacing="-2"')}
  <rect x="${L + 30}" y="290" width="${R - L - 60}" height="360" rx="36" fill="${WHITE}"/>
  ${bluLogo(L + 90, 340, 260)}
  <rect x="${L + 400}" y="340" width="2" height="260" fill="#e5e5ea"/>
  ${t(L + 450, 380, 22, "#bf4800", "LOKASI", 800, 'letter-spacing="4"')}
  ${t(L + 450, 444, 50, NAVY, "Universitas Budi Luhur", 800, 'letter-spacing="-1"')}
  ${t(L + 450, 492, 30, "#3a3a4a", "Petukangan Utara - Jakarta Selatan", 500)}
  <rect x="${L + 450}" y="524" width="620" height="2" fill="#e5e5ea"/>
  ${icon("cal", L + 450, 552, 1.05, NAVY)}${t(L + 496, 580, 28, NAVY, "Minggu, 13 Desember 2026 · 06.00 WIB", 700)}
  ${t(L + 450, 624, 23, "#6e6e73", "Datang lebih awal untuk registrasi ulang.", 500)}
  ${c(722, 26, WHITE, "GOR Ciracas tidak lagi digunakan. Tanggal & waktu tetap.", 500, 'fill-opacity="0.78"')}
  ${footer()}`);

// ---------- 3. Format & fasilitas ----------
const fw = 360, gap = 30, fx = CX - (fw * 3 + gap * 2) / 2;
const s3 = svgOf(`${navyBg(6)}
  ${eyebrow(130, "Format & fasilitas")}
  ${c(222, 76, WHITE, "Baca peta, temukan kontrol.", 800, 'letter-spacing="-2"')}
  ${c(276, 29, SOFT, "Orienteering di dalam labirin, secepat mungkin.", 500)}
  ${feature(fx, 340, fw, "compass", "Labyrinth-O", ["Lintasan labirin", "dengan titik kontrol"])}
  ${feature(fx + fw + gap, 340, fw, "food", "1× makan", ["Untuk setiap", "peserta"])}
  ${feature(fx + (fw + gap) * 2, 340, fw, "trophy", "Sertifikat 1–3", ["Peserta terbaik di", "masing-masing kelas"])}
  ${c(690, 30, WHITE, "Minggu, 13 Desember 2026  ·  Universitas Budi Luhur", 700)}
  ${footer()}`);

// ---------- 4. Perlengkapan ----------
const gw = 270, gg = 26, gx = CX - (gw * 4 + gg * 3) / 2;
const s4 = svgOf(`${navyBg(9)}
  ${eyebrow(130, "Persiapan")}
  ${c(222, 76, WHITE, "Yang perlu kamu bawa.", 800, 'letter-spacing="-2"')}
  ${c(276, 29, SOFT, "Siapkan sebelum berangkat agar lomba berjalan nyaman.", 500)}
  ${feature(gx, 340, gw, "compass", "Kompas", ["Bila punya", "(tidak wajib)"])}
  ${feature(gx + (gw + gg), 340, gw, "bottle", "Botol minum", ["Tetap terhidrasi", "selama kegiatan"])}
  ${feature(gx + (gw + gg) * 2, 340, gw, "shirt", "Pakaian", ["Dresscode pakaian", "olahraga"])}
  ${feature(gx + (gw + gg) * 3, 340, gw, "shoe", "Sepatu", ["Wajib bersepatu", "olahraga"])}
  <rect x="${CX - 430}" y="640" width="860" height="80" rx="40" fill="${ORANGE}"/>
  ${icon("qr", CX - 380, 662, 1.1, NAVY)}${t(CX - 330, 692, 30, NAVY, "Jangan lupa: FiDi (HP / kartu) atau tiket QR", 800)}
  ${footer()}`);

// ---------- 5. Registrasi ulang & penutup ----------
const step = (x: number, n: number, title: string, sub: string[]) => `${glass(x, 330, 360, 230)}
  <circle cx="${x + 60}" cy="${380}" r="30" fill="${ORANGE}"/>${t(x + 60, 392, 32, NAVY, String(n), 800, 'text-anchor="middle"')}
  ${t(x + 36, 458, 32, WHITE, title, 700)}${sub.map((s, i) => t(x + 36, 496 + i * 30, 23, SOFT, s, 500)).join("")}`;
const s5 = svgOf(`${photoBg(0.8)}
  ${eyebrow(130, "Hari H · registrasi ulang")}
  ${c(222, 76, WHITE, "Tunjukkan FiDi, langsung hadir.", 800, 'letter-spacing="-2"')}
  ${c(276, 29, SOFT, "Datang lebih awal agar antrean lancar sebelum kegiatan dimulai.", 500)}
  ${step(L + 15, 1, "Datang ke meja", ["Registrasi ulang di", "Universitas Budi Luhur"])}
  ${step(L + 405, 2, "Pindai QR FiDi", ["Dari HP atau kartu;", "atau tiket QR"])}
  ${step(L + 795, 3, "Siap di start", ["Ikuti arahan panitia", "menuju area lomba"])}
  ${c(636, 28, WHITE, "HP / kartu tertinggal? Sebutkan nama atau nomor FiDi ke panitia.", 600)}
  ${c(706, 40, ORANGE, "Sampai jumpa di garis start!", 800)}
  ${footer("Info: Humas FONI DKI Jakarta · +62 812-3456-7890 (Ferry) · +62 896-0292-1403 (Yuniar)")}`);

const slides = [s1, s2, s3, s4, s5];
for (const [i, svg] of slides.entries()) {
  const file = `${OUT}/slide-${i + 1}.jpg`;
  const raw = await sharp(Buffer.from(svg), { density: 96 }).resize(W, H).png().toBuffer();
  writeFileSync(file, await sharp(raw).flatten({ background: NAVY }).jpeg({ quality: 78, mozjpeg: true, progressive: true }).toBuffer());
  // Pratinjau potongan ponsel 4:3 (tidak untuk diunggah)
  writeFileSync(`${OUT}/.preview-ponsel-${i + 1}.jpg`, await sharp(raw).extract({ left: 450, top: 0, width: 1200, height: 900 }).resize(600).jpeg({ quality: 70 }).toBuffer());
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}
