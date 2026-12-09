/**
 * Carousel feed Instagram (1080×1350): Pra Seleksi I – Road to FORNAS IX 2027 + imbauan pendaftaran klub via Pengcab.
 * Gaya selaras dengan scripts/promo-website.mts (latar terang, judul besar rata tengah).
 * Keluaran: assets/promo/praseleksi-fornas/ (gitignored)
 * Jalankan: npx tsx scripts/promo-praseleksi.mts
 */
import sharp from "sharp";
import { mkdirSync, statSync } from "node:fs";
import { topoLines } from "../src/lib/topo";
import { logoRow } from "./praseleksi-logos.mjs";

const OUT = "assets/promo/praseleksi-fornas";
mkdirSync(OUT, { recursive: true });

const W = 1080, H = 1350, TOTAL = 8;
const BG = "#f5f5f7", TXT = "#1d1d1f", SUB = "#6e6e73", LINK = "#0b57d0", EYE = "#bf4800";
const NAVY = "#080859", ORANGE = "#faae47", MAGENTA = "#e0399b", LINE = "#e5e5ea", GREEN = "#047857";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const c = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") => t(540, y, size, fill, s, weight, `text-anchor="middle" ${extra}`);
const dataUri = (buf: Buffer) => `data:image/png;base64,${buf.toString("base64")}`;
const logo = dataUri(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(920).png().toBuffer());

const soft = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="30" stdDeviation="36" flood-color="#000" flood-opacity="0.11"/></filter>`;
const card = (x: number, y: number, w: number, h: number, r = 36, fill = "#fff") =>
  `<g filter="url(#soft)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/></g>`;
const contours = (peaks: { x: number; y: number; r: number; rings: number; seed: number }[], op = 0.07) =>
  `<g fill="none" stroke="${NAVY}" stroke-opacity="${op}" stroke-linejoin="round">${topoLines(W, H, peaks).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;

/** Simbol orienteering: segitiga start, lingkaran kontrol, lingkaran ganda finish (magenta). */
const startTri = (x: number, y: number, r: number, ang: number) =>
  `<path d="${[0, 1, 2].map((k, i) => { const a = ang + (k * 2 * Math.PI) / 3; return `${i ? "L" : "M"}${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`; }).join(" ")} Z"/>`;
function course(pts: [number, number][], r = 24) {
  const [s, ...rest] = pts; const f = rest.pop()!;
  const SR = r * 1.55, FO = r * 1.7;
  const trim = (a: [number, number], b: [number, number], ra: number, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return `<line x1="${a[0] + (dx / d) * ra}" y1="${a[1] + (dy / d) * ra}" x2="${b[0] - (dx / d) * rb}" y2="${b[1] - (dy / d) * rb}"/>`; };
  const first = rest[0] ?? f;
  const legs = pts.slice(0, -1).map((p, i) => trim(p, pts[i + 1], i === 0 ? SR : r, i === pts.length - 2 ? FO : r)).join("");
  const nums = rest.map(([x, y], i) => t(x + r * 1.3, y - r * 1.3, r * 1.05, MAGENTA, String(i + 1), 800, `text-anchor="middle" stroke="${BG}" stroke-width="${r * 0.3}" paint-order="stroke"`)).join("");
  return `<g fill="none" stroke="${MAGENTA}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">${legs}${startTri(s[0], s[1], SR, Math.atan2(first[1] - s[1], first[0] - s[0]))}${rest.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}<circle cx="${f[0]}" cy="${f[1]}" r="${r * 1.15}"/><circle cx="${f[0]}" cy="${f[1]}" r="${FO}"/></g>${nums}`;
}
const flag = (x: number, y: number, s = 30) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.14}" fill="#fff" stroke="${NAVY}" stroke-opacity="0.2"/><path d="M${x + s} ${y + s * 0.12} V${y + s * 0.86} a${s * 0.14} ${s * 0.14} 0 0 1 -${s * 0.14} ${s * 0.14} H${x} Z" fill="${ORANGE}"/>`;

/** Kerangka slide: logo, nomor, label, judul 2 baris, subjudul; isi visual di bawah. */
function slide(o: { page: number; eyebrow: string; title: [string, string]; sub: string[]; body: string; bg?: string; logos?: boolean }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${soft}</defs>
    <rect width="${W}" height="${H}" fill="${BG}"/>${o.bg ?? ""}
    ${o.logos ? logoRow(W / 2, 66, 62, 52) : `<image href="${logo}" x="${W / 2 - 80}" y="62" width="160" height="70"/>`}
    ${t(1008, 100, 20, "#a1a1a6", `${o.page} / ${TOTAL}`, 500, 'text-anchor="end"')}
    ${c(226, 30, EYE, o.eyebrow, 600)}
    ${c(312, 76, TXT, o.title[0], 700, 'letter-spacing="-2"')}
    ${c(398, 76, TXT, o.title[1], 700, 'letter-spacing="-2"')}
    ${o.sub.map((l, i) => c(466 + i * 42, 29, SUB, l, 500)).join("")}
    ${o.body}
    ${t(72, 1290, 22, "#a1a1a6", "FONI Pengprov DKI Jakarta", 600)}${t(1008, 1290, 22, "#a1a1a6", o.page < TOTAL ? "Geser ›" : "fonijakarta.web.id", 600, 'text-anchor="end"')}
  </svg>`;
}

// Ikon garis sederhana (stroke), 40×40, diposisikan via translate
const ICON = {
  cal: `<rect x="4" y="8" width="32" height="28" rx="6"/><path d="M4 16 H36 M12 4 V11 M28 4 V11"/>`,
  clock: `<circle cx="20" cy="20" r="16"/><path d="M20 11 V20 L26 24"/>`,
  pin: `<path d="M20 37 C20 37 8 25 8 16 a12 12 0 0 1 24 0 C32 25 20 37 20 37 Z"/><circle cx="20" cy="16" r="4.5"/>`,
  trophy: `<path d="M12 6 H28 V16 a8 8 0 0 1 -16 0 Z M12 9 H5 V12 a7 7 0 0 0 7 7 M28 9 H35 V12 a7 7 0 0 1 -7 7 M20 24 V31 M13 35 H27"/>`,
  food: `<path d="M10 4 V14 a4 4 0 0 0 8 0 V4 M14 4 V36 M28 36 V4 C23 6 22 14 22 20 H28"/>`,
  compass: `<circle cx="20" cy="20" r="16"/><path d="M26 14 L22.5 22.5 L14 26 L17.5 17.5 Z"/><circle cx="20" cy="20" r="1.2"/>`,
  bottle: `<path d="M16 4 H24 V9 C27 11 29 14 29 18 V34 a3 3 0 0 1 -3 3 H14 a3 3 0 0 1 -3 -3 V18 C11 14 13 11 16 9 Z M11 22 H29"/>`,
  shirt: `<path d="M14 5 L5 10 L8 18 L12 16 V35 H28 V16 L32 18 L35 10 L26 5 C25 8 23 10 20 10 C17 10 15 8 14 5 Z"/>`,
  shoe: `<path d="M5 30 V15 H13 C14 20 18 22 23 23 L32 25 C35 26 36 28 36 30 V32 H5 Z M5 27 H36 M15 18 L18 16 M18 21 L21 19"/>`,
  phone: `<path d="M9 5 H15 L18 13 L14 16 a20 20 0 0 0 10 10 L27 22 L35 25 V31 a4 4 0 0 1 -4 4 C17 35 5 23 5 9 a4 4 0 0 1 4 -4 Z"/>`,
};
const icon = (k: keyof typeof ICON, x: number, y: number, col = NAVY, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</g>`;

const EVENT = { hari: "Minggu", tgl: "13", bln: "Desember 2026", jam: "06.00 WIB s.d. selesai", tempat: "Lokasi diumumkan 10 Desember", alamat: "Kamis, pukul 20.00 WIB · via akun FONI DKI & Pengcab", kota: "Kamis, pukul 20.00 WIB" };

// ---------- 1. Cover: foto Labyrinth-O sebagai latar ----------
const photo = `data:image/jpeg;base64,${(await sharp("assets/promo/praseleksi-fornas/bg-labyrinth.jpg").resize(1080, 920, { fit: "cover", position: "centre" }).sharpen().modulate({ saturation: 1.08 }).jpeg({ quality: 88 }).toBuffer()).toString("base64")}`;
const s1 = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${soft}
    <linearGradient id="ov" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BG}" stop-opacity="1"/><stop offset="0.22" stop-color="${BG}" stop-opacity="0"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <image href="${photo}" x="0" y="430" width="${W}" height="920" preserveAspectRatio="xMidYMid slice"/>
  <rect x="0" y="430" width="${W}" height="920" fill="url(#ov)"/>
  ${logoRow(W / 2, 62, 62, 48, 200)}
  ${t(1008, 100, 20, "#a1a1a6", `1 / ${TOTAL}`, 500, 'text-anchor="end"')}
  <rect x="${540 - 190}" y="190" width="380" height="50" rx="25" fill="${ORANGE}"/>${c(224, 22, NAVY, "ROAD TO FORNAS IX 2027", 800, 'letter-spacing="2"')}
  ${c(342, 96, TXT, "Pra Seleksi I", 800, 'letter-spacing="-3"')}
  ${c(440, 86, EYE, "Labyrinth-O.", 800, 'letter-spacing="-2.5"')}
  ${c(504, 28, SUB, "Langkah pertama menuju FORNAS IX 2027, Sulawesi Tengah.", 500)}
  ${card(90, 990, 900, 230, 34)}
  <rect x="120" y="1020" width="180" height="170" rx="24" fill="${NAVY}"/>
  ${t(210, 1058, 22, ORANGE, "DES 2026", 800, 'text-anchor="middle" letter-spacing="3"')}
  ${t(210, 1140, 90, "#fff", EVENT.tgl, 800, 'text-anchor="middle" letter-spacing="-3"')}
  ${t(210, 1174, 22, "rgba(255,255,255,0.75)", EVENT.hari, 600, 'text-anchor="middle"')}
  ${icon("clock", 336, 1030, NAVY, 0.9)}${t(388, 1060, 32, TXT, EVENT.jam, 700)}
  <rect x="336" y="1088" width="624" height="2" fill="${LINE}"/>
  ${icon("pin", 336, 1110, NAVY, 0.9)}${t(388, 1140, 29, TXT, EVENT.tempat, 700)}${t(388, 1176, 22, SUB, `${EVENT.kota} · klub/komunitas terdaftar`, 500)}
  ${t(72, 1290, 22, "rgba(255,255,255,0.85)", "FONI Pengprov DKI Jakarta", 600)}${t(1008, 1290, 22, "rgba(255,255,255,0.85)", "Geser ›", 600, 'text-anchor="end"')}
</svg>`;

// ---------- 2. Detail ----------
const row = (y: number, k: keyof typeof ICON, label: string, main: string[], note?: string) =>
  `${icon(k, 150, y - 2)}${t(212, y + 12, 20, "#a1a1a6", label.toUpperCase(), 700, 'letter-spacing="2.5"')}
   ${main.map((m, i) => t(212, y + 54 + i * 40, 33, TXT, m, 700)).join("")}${note ? t(212, y + 54 + main.length * 40 + 2, 24, SUB, note, 500) : ""}`;
const s2 = slide({
  page: 2, eyebrow: "Catat tanggalnya",
  title: ["Waktu &", "tempat."],
  sub: ["Datang lebih awal untuk registrasi ulang", "sebelum kegiatan dimulai."],
  body: `${card(110, 590, 860, 640)}
    ${row(630, "cal", "Hari & tanggal", [`${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln}`])}
    <rect x="150" y="736" width="780" height="2" fill="${LINE}"/>
    ${row(770, "clock", "Waktu", [EVENT.jam])}
    <rect x="150" y="876" width="780" height="2" fill="${LINE}"/>
    ${row(910, "pin", "Lokasi", ["Diumumkan Kamis, 10 Desember 2026"], "Pukul 20.00 WIB, via akun resmi FONI DKI Jakarta & Pengcab.")}
    <rect x="150" y="1050" width="780" height="2" fill="${LINE}"/>
    ${row(1084, "trophy", "Menuju", ["FORNAS IX 2027, Sulawesi Tengah"], "29 Agustus – 5 September 2027")}`,
});

// ---------- 3. Jenis lomba & fasilitas ----------
/** Ilustrasi labirin: dinding sekat + rute magenta menyusuri celah, start di kiri, finish di kanan. */
const maze = () => {
  const x0 = 260, y0 = 640, x1 = 820, y1 = 830;
  const walls = [
    `M${x0} ${y0} H${x1} V650`, `M${x1} 705 V${y1} H${x0} V735`, `M${x0} 670 V${y0}`, // tepi + celah masuk (kiri) & keluar (kanan)
    `M380 ${y0} V760`, `M500 ${y1} V710`, `M620 ${y0} V760`, `M740 ${y1} V710`,
  ];
  const route: [number, number][] = [[235, 702], [320, 702], [320, 795], [440, 795], [440, 675], [560, 675], [560, 795], [680, 795], [680, 675], [870, 677]];
  return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#f5f5f7"/>
    <g fill="none" stroke="${NAVY}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${walls.map((d) => `<path d="${d}"/>`).join("")}</g>
    <g fill="none" stroke="${MAGENTA}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" stroke-dasharray="1 0">
      <polyline points="${route.slice(0, -1).map((p) => p.join(",")).join(" ")} 852,677"/>
      ${startTri(205, 702, 30, 0)}
      <circle cx="440" cy="795" r="20" fill="#f5f5f7"/><circle cx="680" cy="675" r="20" fill="#f5f5f7"/>
      <circle cx="890" cy="677" r="22"/><circle cx="890" cy="677" r="34"/></g>
    ${t(440, 803, 22, MAGENTA, "1", 800, 'text-anchor="middle"')}${t(680, 683, 22, MAGENTA, "2", 800, 'text-anchor="middle"')}`;
};
const medal = (x: number, y: number, n: number, col: string) =>
  `<circle cx="${x}" cy="${y}" r="22" fill="${col}"/>${t(x, y + 9, 24, "#fff", String(n), 800, 'text-anchor="middle"')}`;
const s3 = slide({
  page: 3, eyebrow: "Format & fasilitas",
  title: ["Jenis lomba", "Labyrinth-O."],
  sub: ["Orienteering di dalam labirin: baca peta,", "temukan kontrol, secepat mungkin."],
  body: `${card(110, 590, 860, 620)}
    ${maze()}
    <rect x="150" y="872" width="780" height="2" fill="${LINE}"/>
    ${icon("food", 150, 912)}${t(212, 924, 20, "#a1a1a6", "UNTUK SETIAP PESERTA", 700, 'letter-spacing="2.5"')}
    ${t(212, 966, 33, TXT, "1× makan", 700)}
    <rect x="150" y="1010" width="780" height="2" fill="${LINE}"/>
    ${icon("trophy", 150, 1048)}${t(212, 1060, 20, "#a1a1a6", "DI MASING-MASING KELAS", 700, 'letter-spacing="2.5"')}
    ${t(212, 1102, 33, TXT, "Sertifikat terbaik 1, 2, 3", 700)}${t(212, 1144, 24, SUB, "Untuk peserta terbaik setiap kelas.", 500)}
    ${medal(790, 1090, 1, "#e0a800")}${medal(845, 1090, 2, "#a3aab4")}${medal(900, 1090, 3, "#c27a3a")}`,
});

// ---------- 4. Perlengkapan yang dibawa ----------
const gear = (y: number, k: keyof typeof ICON, title: string, sub: string) =>
  `<circle cx="190" cy="${y}" r="38" fill="#fff4e0"/>${icon(k, 170, y - 20, "#b45309")}
   ${t(258, y - 4, 31, TXT, title, 700)}${t(258, y + 36, 24, SUB, sub, 500)}`;
const sGear = slide({
  page: 4, eyebrow: "Persiapan",
  title: ["Yang perlu", "kamu bawa."],
  sub: ["Siapkan sebelum berangkat ke lokasi", "agar lomba berjalan nyaman."],
  body: `${card(110, 580, 860, 640)}
    ${gear(670, "compass", "Kompas", "Bawa bila punya (tidak wajib).")}
    <rect x="150" y="740" width="780" height="2" fill="${LINE}"/>
    ${gear(820, "bottle", "Botol minum", "Tetap terhidrasi selama kegiatan.")}
    <rect x="150" y="890" width="780" height="2" fill="${LINE}"/>
    ${gear(970, "shirt", "Pakaian olahraga", "Dresscode: pakaian olahraga yang nyaman.")}
    <rect x="150" y="1040" width="780" height="2" fill="${LINE}"/>
    ${gear(1120, "shoe", "Bersepatu", "Wajib memakai sepatu olahraga.")}`,
});

// ---------- 5. Syarat: klub terdaftar ----------
const checkItem = (y: number, title: string, sub: string, col = GREEN) =>
  `<circle cx="180" cy="${y}" r="24" fill="${col}"/><path d="M169 ${y} l8 8 l14 -16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
   ${t(230, y + 4, 31, TXT, title, 700)}${t(230, y + 44, 24, SUB, sub, 500)}`;
const s4 = slide({
  page: 5, eyebrow: "Syarat peserta",
  title: ["Pastikan klubmu", "sudah terdaftar."],
  sub: ["Peserta pra seleksi berasal dari klub/komunitas", "yang terdaftar di FONI DKI Jakarta."],
  body: `${card(110, 600, 860, 560)}
    ${checkItem(680, "Klub sudah terdaftar?", "Kamu siap ikut pra seleksi.")}
    <rect x="150" y="766" width="780" height="2" fill="${LINE}"/>
    ${checkItem(830, "Belum terdaftar?", "Daftarkan klub lewat Pengcab di wilayahmu.", ORANGE)}
    <rect x="150" y="916" width="780" height="2" fill="${LINE}"/>
    ${checkItem(980, "Belum punya klub?", "Tetap hubungi Pengcab untuk arahan lebih lanjut.", LINK)}
    <rect x="150" y="1066" width="780" height="2" fill="${LINE}"/>
    ${flag(150, 1094, 34)}${t(204, 1121, 25, NAVY, "Segera, sebelum Minggu, 13 Desember 2026.", 700)}`,
});

// ---------- 6. Alur pendaftaran ----------
const step = (y: number, n: number, title: string[], sub: string) =>
  `<circle cx="190" cy="${y + 10}" r="38" fill="${NAVY}"/>${t(190, y + 24, 38, ORANGE, String(n), 800, 'text-anchor="middle"')}
   ${title.map((l, i) => t(258, y + 4 + i * 38, 31, TXT, l, 700)).join("")}${t(258, y + 4 + title.length * 38 + 4, 24, SUB, sub, 500)}`;
const s5 = slide({
  page: 6, eyebrow: "Alur pendaftaran klub",
  title: ["Tiga langkah,", "lewat Pengcab."],
  sub: ["Pendaftaran klub dilakukan melalui Pengurus", "Cabang sesuai wilayah klub."],
  body: `${card(110, 590, 860, 560)}
    <path d="M190 690 V1030" stroke="${LINE}" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
    ${step(650, 1, ["Isi formulir pendaftaran"], "Formulir dibagikan dalam bentuk soft copy.")}
    ${step(820, 2, ["Hubungi pengurus Pengcab"], "Melalui contact person di slide berikutnya.")}
    ${step(990, 3, ["Serahkan formulir ke Pengcab"], "Untuk pendataan dan administrasi lebih lanjut.")}`,
});

// ---------- 7. Contact person ----------
const CP: [string, string, string][] = [
  ["Jakarta Barat", "Alif", "0851 6126 5742"],
  ["Jakarta Selatan", "Ranu", "0895 1740 7358"],
  ["Jakarta Timur", "Feri", "0812 8365 1917"],
  ["Jakarta Pusat", "Yohanes", "0878 8949 1658"],
];
const cpCard = (x: number, y: number, [wil, nama, hp]: [string, string, string]) =>
  `${card(x, y, 410, 270, 32)}
   ${flag(x + 34, y + 36, 32)}${t(x + 82, y + 62, 20, "#a1a1a6", "PENGCAB FONI", 700, 'letter-spacing="2.5"')}
   ${t(x + 34, y + 128, 36, TXT, wil, 700, 'letter-spacing="-0.5"')}
   ${icon("phone", x + 34, y + 160, LINK, 0.8)}${t(x + 76, y + 186, 30, LINK, hp, 700)}
   ${t(x + 34, y + 232, 25, SUB, `a.n. ${nama}`, 500)}`;
const s6 = slide({
  page: 7, eyebrow: "Contact person",
  title: ["Hubungi Pengcab", "di wilayahmu."],
  sub: ["Untuk pendaftaran klub maupun penggiat", "yang belum tergabung dalam klub."],
  body: `${CP.map((cp, i) => cpCard(110 + (i % 2) * 450, 580 + Math.floor(i / 2) * 290, cp)).join("")}
    ${t(540, 1188, 20, "#a1a1a6", "INFORMASI · HUMAS FONI DKI JAKARTA", 700, 'text-anchor="middle" letter-spacing="2.5"')}
    ${t(540, 1228, 26, LINK, "+62 812-3456-7890 (Ferry)  ·  +62 896-0292-1403 (Yuniar)", 700, 'text-anchor="middle"')}`,
});

// ---------- 8. Penutup ----------
const s7 = slide({
  page: 8, logos: true, eyebrow: "Sampai jumpa",
  title: ["Sampai jumpa", "di garis start."],
  sub: [`${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln} · ${EVENT.jam}`, "Lokasi diumumkan Kamis, 10 Desember, 20.00 WIB"],
  bg: contours([{ x: 540, y: 980, r: 560, rings: 10, seed: 11 }], 0.06),
  body: `${course([[250, 760], [400, 900], [680, 860], [820, 1010]], 26)}
    ${card(190, 1080, 700, 150, 32)}
    ${t(540, 1140, 28, TXT, "Bidang Organisasi & Bidang Kompetisi", 700, 'text-anchor="middle"')}
    ${t(540, 1182, 26, SUB, "FONI Pengprov DKI Jakarta", 500, 'text-anchor="middle"')}`,
});

const jobs: [string, string][] = [
  ["feed-1-pra-seleksi", s1], ["feed-2-waktu-tempat", s2], ["feed-3-lomba-fasilitas", s3], ["feed-4-perlengkapan", sGear],
  ["feed-5-syarat-klub", s4], ["feed-6-alur-pendaftaran", s5], ["feed-7-contact-person", s6], ["feed-8-sampai-jumpa", s7],
];
for (const [name, markup] of jobs) {
  const file = `${OUT}/${name}.png`;
  await sharp(Buffer.from(markup), { density: 144 }).resize(W).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toFile(file);
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}
