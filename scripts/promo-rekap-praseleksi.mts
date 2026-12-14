/**
 * Rekap Pra Seleksi I – Road to FORNAS IX 2027 (13 Desember 2026): carousel feed 1080×1350 (8 slide) + story 1080×1920 (5 frame).
 * Data hasil: berkas hasil SiTiming final (6 kelas, 68 start). Foto: assets/promo/rekap-praseleksi/foto/src/<IMG>.jpg (konversi dari Drive, gitignored); tata letak kolase campur.
 * Gaya selaras dengan scripts/promo-praseleksi.mts (latar terang, judul besar rata tengah, navy/oranye).
 * Keluaran: assets/promo/rekap-praseleksi/ (gitignored)
 * Jalankan: npx tsx scripts/promo-rekap-praseleksi.mts
 */
import sharp from "sharp";
import { mkdirSync, statSync } from "node:fs";
import { topoLines } from "../src/lib/topo";
import { BLU_RATIO, bluLogo, logoRow } from "./praseleksi-logos.mjs";

const DIR = "assets/promo/rekap-praseleksi";
const FOTO = `${DIR}/foto`;
const OUT = `${DIR}/desain`;
mkdirSync(OUT, { recursive: true });

const W = 1080, H = 1350, SH = 1920, TOTAL = 8;
const BG = "#f5f5f7", TXT = "#1d1d1f", SUB = "#6e6e73", EYE = "#bf4800", MUTE = "#a1a1a6", LINE = "#e5e5ea";
const NAVY = "#080859", ORANGE = "#faae47";
const MEDAL = ["#d4a017", "#9aa0a6", "#b8763e"];
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const c = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") => t(540, y, size, fill, s, weight, `text-anchor="middle" ${extra}`);
const soft = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#000" flood-opacity="0.10"/></filter>`;
const card = (x: number, y: number, w: number, h: number, r = 32, fill = "#fff") =>
  `<g filter="url(#soft)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/></g>`;
const contours = (h: number, seed: number, op = 0.05) =>
  `<g fill="none" stroke="${NAVY}" stroke-opacity="${op}" stroke-linejoin="round">${topoLines(W, h, [{ x: 540, y: h * 0.6, r: 640, rings: 10, seed }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;

/** "Didukung oleh" + logo Universitas Budi Luhur. Rata kiri di x, atau rata tengah bila center. `dark` = latar gelap. */
const support = (x: number, y: number, h: number, o: { center?: boolean; dark?: boolean } = {}) => {
  const lw = h * BLU_RATIO, tw = 13.2 * (h / 44) * 22, w = lw + 16 + tw;
  const x0 = o.center ? x - w / 2 : x;
  const sub = o.dark ? "rgba(255,255,255,0.7)" : MUTE, main = o.dark ? "#fff" : TXT;
  return `${bluLogo(x0, y, h, o.dark)}${t(x0 + lw + (o.dark ? 26 : 16), y + h * 0.42, h * 0.38, sub, "Didukung oleh", 600)}${t(x0 + lw + (o.dark ? 26 : 16), y + h * 0.88, h * 0.46, main, "Universitas Budi Luhur", 700)}`;
};

/** Foto sebagai data URI (dipotong pas ukuran target). */
const photo = async (file: string, w: number, h: number, pos = "centre") =>
  `data:image/jpeg;base64,${(await sharp(`${FOTO}/${file}`).rotate().resize(Math.round(w * 1.5), Math.round(h * 1.5), { fit: "cover", position: pos }).jpeg({ quality: 86 }).toBuffer()).toString("base64")}`;
let clipN = 0;
/** Gambar membulat di (x, y). */
const img = (uri: string, x: number, y: number, w: number, h: number, r = 28) => {
  const id = `cp${clipN++}`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><image href="${uri}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
};

// ---------- Data hasil (final) ----------
/** Ganti kode klub dari sistem timing dengan nama lengkap bila perlu, lalu jalankan ulang. */
const CLUB: Record<string, string> = { "NON KLU": "Non-klub", JAYAKAR: "Jayakarta Orienteering", NUSAPAL: "Nusapala IBN", VETERAN: "Veteran Orienteering Club", STAPALA: "Tim Orienteering STAPALA", BALUKUW: "Balukuwana PoliMedia", WANAPRA: "Wanaprasta 90", TIGMAPA: "Tigmapala", "TIM ORI": "Tim Orienteering STAPALA", TEPEPA: "TEPEPA (Teknik Pembangunan Pecinta Alam)" };
const club = (code: string) => CLUB[code] ?? code;
const titleCase = (s: string) => s.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1));
type Res = { name: string; club: string; time: string };
type Cls = { code: string; label: string; start: number; finish: number; podium: Res[] };
const r = (name: string, cl: string, time: string): Res => ({ name: titleCase(name), club: club(cl), time });
const PUTRA: Cls[] = [
  { code: "M18", label: "Putra 18", start: 28, finish: 14, podium: [r("Mohamad Azriel Aliansyah", "TEPEPA", "5:31"), r("Albert Septian Saputra", "JAYAKAR", "5:44"), r("Anugrah Ramadhan Priyadi", "TEPEPA", "6:52")] },
  { code: "M20", label: "Putra 20", start: 1, finish: 1, podium: [r("Zaidan syafiq khairullah", "VETERAN", "12:58")] },
  { code: "M21", label: "Putra 21", start: 8, finish: 6, podium: [r("Muhamad Randi", "JAYAKAR", "7:23"), r("Hardy Dwi Saputra", "NON KLU", "8:24"), r("Wigananda Pramudhita", "NON KLU", "8:27")] },
];
const PUTRI: Cls[] = [
  { code: "W18", label: "Putri 18", start: 20, finish: 6, podium: [r("Zaskia Lathifah", "VETERAN", "8:36"), r("Citra Laysha Ramadhani", "TIGMAPA", "10:39"), r("Keyla Fairuz Mazidah", "WANAPRA", "11:07")] },
  { code: "W20", label: "Putri 20", start: 8, finish: 5, podium: [r("Diana Bunga Herlianti", "NUSAPAL", "10:50"), r("Ardhita Endang Prastika", "BALUKUW", "13:25"), r("Tastaqbilina Nur Islami", "TIM ORI", "13:34")] },
  { code: "W21", label: "Putri 21", start: 3, finish: 2, podium: [r("Caroline Roberth", "JAYAKAR", "9:28"), r("Azkia fajrin fauzia", "STAPALA", "13:07")] },
];
const ALL = [...PUTRA, ...PUTRI];
const START = ALL.reduce((s, k) => s + k.start, 0);
/** Jumlah klub berbeda di hasil timing (tanpa peserta non-klub). */
const CLUBS = 17; // TIM ORI & STAPALA = klub yang sama
const sec = (m: string) => { const [a, b] = m.split(":").map(Number); return a * 60 + b; };
const gap = (a: string, b: string) => { const d = sec(b) - sec(a); return `+${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`; };

// ---------- Kerangka slide feed ----------
function slide(o: { page: number; eyebrow: string; title: [string, string]; sub?: string[]; body: string; dark?: boolean; support?: boolean }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${soft}</defs>
    <rect width="${W}" height="${H}" fill="${BG}"/>${contours(H, o.page + 3)}
    ${logoRow(W / 2, 62, 56, 46, 190)}
    ${t(1008, 98, 20, MUTE, `${o.page} / ${TOTAL}`, 500, 'text-anchor="end"')}
    ${c(214, 28, EYE, o.eyebrow, 600)}
    ${c(296, 72, TXT, o.title[0], 700, 'letter-spacing="-2"')}
    ${c(378, 72, TXT, o.title[1], 700, 'letter-spacing="-2"')}
    ${(o.sub ?? []).map((l, i) => c(440 + i * 38, 27, SUB, l, 500)).join("")}
    ${o.body}
    ${o.support ? support(72, 1272, 46) : t(72, 1304, 22, MUTE, "FONI Pengprov DKI Jakarta", 600)}${t(1008, 1304, 22, MUTE, o.page < TOTAL ? "Geser ›" : "fonijakarta.web.id", 600, 'text-anchor="end"')}
  </svg>`;
}

const medal = (x: number, y: number, rank: number, s = 1) =>
  `<circle cx="${x}" cy="${y}" r="${21 * s}" fill="${MEDAL[rank]}"/><circle cx="${x}" cy="${y}" r="${16 * s}" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="2"/>${t(x, y + 8 * s, 22 * s, "#fff", String(rank + 1), 800, 'text-anchor="middle"')}`;

/** Kartu podium satu kelas di (x, y) lebar w; kembalikan [markup, tinggi]. */
function classCard(k: Cls, x: number, y: number, w: number): [string, number] {
  const HEAD = 58, ROW = 66, PAD = 12;
  const h = HEAD + k.podium.length * ROW + PAD;
  const rows = k.podium.map((p, i) => {
    const ry = y + HEAD + i * ROW;
    return `${i ? `<rect x="${x + 28}" y="${ry}" width="${w - 56}" height="1.5" fill="${LINE}"/>` : ""}
      ${medal(x + 54, ry + ROW / 2, i)}
      ${t(x + 94, ry + 30, 27, TXT, p.name, 700)}
      ${t(x + 94, ry + 56, 19, SUB, p.club, 600, 'letter-spacing="0.5"')}
      ${t(x + w - 32, ry + 38, 30, i ? TXT : NAVY, p.time, 800, 'text-anchor="end"')}
      ${i ? t(x + w - 32, ry + 60, 17, MUTE, gap(k.podium[0].time, p.time), 600, 'text-anchor="end"') : ""}`;
  }).join("");
  return [`${card(x, y, w, h, 26)}
    <path d="M${x} ${y + 26} a26 26 0 0 1 26 -26 H${x + w - 26} a26 26 0 0 1 26 26 V${y + HEAD} H${x} Z" fill="${NAVY}"/>
    ${t(x + 30, y + 39, 26, ORANGE, k.code, 800, 'letter-spacing="1"')}${t(x + 104, y + 39, 22, "#fff", k.label, 600)}
    ${t(x + w - 30, y + 38, 19, "rgba(255,255,255,0.7)", `${k.start} atlet`, 500, 'text-anchor="end"')}
    ${rows}`, h];
}
function podiumBody(list: Cls[], y0: number, x = 110, w = 860) {
  let y = y0, out = "";
  for (const k of list) { const [m, h] = classCard(k, x, y, w); out += m; y += h + 14; }
  return out;
}

// ---------- Kolase (mosaik foto + kotak teks) ----------
/** Sel kolase dalam satuan grid: kolom c, baris r, lebar w, tinggi h; isi foto (nomor IMG) atau kotak teks. */
type Tile = { bg: string; fg: string; big: string; unit?: string; label: string; note?: string; noteFg?: string };
type Cell = { c: number; r: number; w?: number; h?: number; img?: string; pos?: string; tile?: Tile; cap?: string };
const src = (n: string) => `src/${n}.jpg`;
const caption = (x: number, y: number, s: string) =>
  `<rect x="${x}" y="${y}" width="${s.length * 10.6 + 32}" height="38" rx="19" fill="#000" fill-opacity="0.58"/>${t(x + 16, y + 26, 18, "#fff", s, 600)}`;
/** Mosaik di kotak (x, y, w, h) dengan grid cols×rows, jarak `gap`, sudut `rad`. */
async function mosaic(x: number, y: number, w: number, h: number, cols: number, rows: number, cells: Cell[], gap = 10, rad = 22) {
  const cw = (w - gap * (cols - 1)) / cols, rh = (h - gap * (rows - 1)) / rows;
  let out = "";
  for (const k of cells) {
    const cx = x + k.c * (cw + gap), cy = y + k.r * (rh + gap);
    const ww = (k.w ?? 1) * cw + ((k.w ?? 1) - 1) * gap, hh = (k.h ?? 1) * rh + ((k.h ?? 1) - 1) * gap;
    if (k.img) out += img(await photo(src(k.img), ww, hh, k.pos), cx, cy, ww, hh, rad);
    if (k.tile) {
      const tl = k.tile, bs = Math.min(104, hh * 0.42);
      out += `<rect x="${cx}" y="${cy}" width="${ww}" height="${hh}" rx="${rad}" fill="${tl.bg}"/>
        ${t(cx + 30, cy + hh - 30 - (tl.note ? 30 : 0) - 34, bs, tl.fg, tl.big, 800, 'letter-spacing="-3"')}
        ${tl.unit ? t(cx + 34 + tl.big.length * bs * 0.56, cy + hh - 64 - (tl.note ? 30 : 0), bs * 0.32, tl.fg, tl.unit, 700) : ""}
        ${t(cx + 32, cy + hh - 30 - (tl.note ? 30 : 0), 24, tl.fg, tl.label, 700)}
        ${tl.note ? t(cx + 32, cy + hh - 28, 17, tl.noteFg ?? tl.fg, tl.note, 500) : ""}`;
    }
    if (k.cap) out += caption(cx + 14, cy + hh - 52, k.cap);
  }
  return out;
}
const NAVY_TILE = (big: string, label: string, note?: string, unit?: string): Tile => ({ bg: NAVY, fg: "#fff", big, label, note, unit, noteFg: "rgba(255,255,255,0.7)" });
const ORANGE_TILE = (big: string, label: string, note?: string, unit?: string): Tile => ({ bg: ORANGE, fg: NAVY, big, label, note, unit });
const WHITE_TILE = (big: string, label: string, note?: string, unit?: string): Tile => ({ bg: "#fff", fg: EYE, big, label, note, unit, noteFg: SUB });

// ---------- Slide 1: cover (judul + kolase campur) ----------
const s1 = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${soft}</defs>
  <rect width="${W}" height="${H}" fill="${BG}"/>${contours(H, 2)}
  ${logoRow(W / 2, 62, 56, 46, 190)}
  ${t(1008, 98, 20, MUTE, `1 / ${TOTAL}`, 500, 'text-anchor="end"')}
  <rect x="${540 - 165}" y="168" width="330" height="50" rx="25" fill="${ORANGE}"/>${c(202, 22, NAVY, "REKAP KEGIATAN", 800, 'letter-spacing="3"')}
  ${c(310, 90, TXT, "Pra Seleksi I", 800, 'letter-spacing="-3"')}
  ${c(398, 78, EYE, "telah selesai.", 800, 'letter-spacing="-2.5"')}
  ${c(456, 25, SUB, "Road to FORNAS IX 2027 · Labyrinth-O · 13 Desember 2026", 500)}
  ${await mosaic(40, 494, 1000, 762, 4, 3, [
    { c: 0, r: 0, w: 2, h: 2, img: "6792" },
    { c: 2, r: 0, tile: NAVY_TILE(String(START), "atlet start") },
    { c: 3, r: 0, h: 2, img: "6790", pos: "north" },
    { c: 2, r: 1, img: "6831" },
    { c: 0, r: 2, img: "6810" },
    { c: 1, r: 2, tile: ORANGE_TILE("6", "kelas") },
    { c: 2, r: 2, w: 2, img: "6825" },
  ])}
  ${support(72, 1272, 46)}${t(1008, 1304, 22, MUTE, "Geser ›", 600, 'text-anchor="end"')}
</svg>`;

// ---------- Slide 2: dalam angka (bento angka + foto) ----------
const s2 = slide({
  page: 2, eyebrow: "Dalam angka",
  title: ["Cepat saja", "tidak cukup."],
  sub: ["Labyrinth-O menuntut kecepatan sekaligus ketelitian."],
  body: await mosaic(40, 512, 1000, 740, 3, 3, [
    { c: 0, r: 0, tile: NAVY_TILE(String(START), "Atlet start", "dari klub se-DKI Jakarta") },
    { c: 1, r: 0, w: 2, img: "7095" },
    { c: 0, r: 1, img: "6806" },
    { c: 1, r: 1, tile: ORANGE_TILE(String(CLUBS), "Klub", "ikut ambil bagian") },
    { c: 2, r: 1, img: "6835" },
    { c: 0, r: 2, img: "6823" },
    { c: 1, r: 2, tile: WHITE_TILE("13", "Selisih tertipis", "juara 1 & 2 M18", "dtk") },
    { c: 2, r: 2, tile: NAVY_TILE("6", "Kelas", "M/W 18 · 20 · 21") },
  ]),
});

// ---------- Slide 3–4: podium (strip kolase + kartu hasil) ----------
const strip = async (ids: [string, string?][], y: number, h: number) =>
  mosaic(110, y, 860, h, 3, 1, ids.map(([n, pos], i) => ({ c: i, r: 0, img: n, pos })), 10, 20);
const s3 = slide({ page: 3, eyebrow: "Hasil · Putra", title: ["Podium putra.", ""], body: `${await strip([["6911", "north"], ["6765"], ["6792"]], 330, 120)}${podiumBody(PUTRA, 472)}` });
const s4 = slide({ page: 4, eyebrow: "Hasil · Putri", title: ["Podium putri.", ""], body: `${await strip([["6921", "north"], ["6831"], ["6806"]], 330, 120)}${podiumBody(PUTRI, 472)}` });

// ---------- Slide 5: di lintasan (mosaik 8 foto) ----------
const s5 = slide({
  page: 5, eyebrow: "Di lintasan",
  title: ["Baca peta, temukan point,", "dan jangan HIHU."],
  body: await mosaic(40, 420, 1000, 840, 4, 4, [
    { c: 0, r: 0, w: 2, h: 2, img: "6810" },
    { c: 2, r: 0, h: 2, img: "6831" },
    { c: 3, r: 0, h: 2, img: "6790", pos: "north" },
    { c: 0, r: 2, h: 2, img: "6835" },
    { c: 1, r: 2, w: 2, img: "7095" },
    { c: 3, r: 2, h: 2, img: "6789" },
    { c: 1, r: 3, img: "6808" },
    { c: 2, r: 3, img: "6777" },
  ]),
});

// ---------- Slide 6: di luar lintasan ----------
const s6 = slide({
  page: 6, eyebrow: "Di luar lintasan",
  title: ["Lebih dari", "sekadar lomba."],
  body: await mosaic(40, 420, 1000, 840, 3, 4, [
    { c: 0, r: 0, w: 2, h: 2, img: "6869", cap: "Pembukaan & briefing" },
    { c: 2, r: 0, img: "6729" },
    { c: 2, r: 1, img: "6841" },
    { c: 0, r: 2, h: 2, img: "6911", pos: "north", cap: "Sertifikat juara" },
    { c: 1, r: 2, w: 2, img: "6948", cap: "Perkenalan Pengcab FONI" },
    { c: 1, r: 3, img: "7097" },
    { c: 2, r: 3, img: "6921", pos: "north" },
  ]),
});

// ---------- Slide 7: penutup ----------
const s7 = slide({
  page: 7, eyebrow: "Terima kasih", support: true,
  title: ["Sampai jumpa", "di tahap berikutnya."],
  sub: ["Untuk atlet, pelatih, klub, panitia, dan", "Universitas Budi Luhur."],
  body: `${await mosaic(40, 520, 1000, 520, 3, 2, [
    { c: 0, r: 0, w: 2, h: 2, img: "7133" },
    { c: 2, r: 0, img: "6841" },
    { c: 2, r: 1, img: "6849" },
  ])}
    ${card(40, 1062, 1000, 170, 24, NAVY)}
    ${t(80, 1120, 22, ORANGE, "HASIL LENGKAP SEMUA KELAS", 800, 'letter-spacing="2"')}
    ${t(80, 1170, 38, "#fff", "fonijakarta.web.id", 800)}
    ${t(80, 1206, 21, "rgba(255,255,255,0.75)", "Menu Event › Pra Seleksi I · waktu & peringkat seluruh atlet", 500)}`,
});

// ---------- Slide 8: ajakan daftar klub ke Pengcab ----------
const PENGCAB: { wil: string; nama: string; hp: string; logo: string; ratio: number }[] = [];
for (const [wil, nama, hp, file] of [["Jakarta Barat", "Alif", "0851-6126-5742", "jakarta-barat"], ["Jakarta Selatan", "Ranu", "0895-1740-7358", "jakarta-selatan"], ["Jakarta Timur", "Feri", "0812-8365-1917", "jakarta-timur"], ["Jakarta Pusat", "Yohanes", "0878-8949-1658", "jakarta-pusat"]]) {
  const buf = await sharp(`public/logo/pengcab/${file}.png`).trim({ threshold: 10 }).resize({ height: 160 }).png().toBuffer();
  const m = await sharp(buf).metadata();
  PENGCAB.push({ wil, nama, hp, logo: `data:image/png;base64,${buf.toString("base64")}`, ratio: (m.width ?? 1) / (m.height ?? 1) });
}
const phoneIcon = (x: number, y: number, s = 0.6, col = EYE) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5 H15 L18 13 L14 16 a20 20 0 0 0 10 10 L27 22 L35 25 V31 a4 4 0 0 1 -4 4 C17 35 5 23 5 9 a4 4 0 0 1 4 -4 Z"/></g>`;
/** Kartu kontak Pengcab: logo di atas (feed, sempit) atau di kiri (story, lebar). */
const pcCard = (pc: (typeof PENGCAB)[number], x: number, y: number, w: number, h: number, wide = false) => {
  const lh = wide ? 64 : 46, lw = Math.min(pc.ratio * lh, wide ? 220 : 300);
  const tx = wide ? x + 40 + 230 : x + 32, ty = wide ? y + 46 : y + 28 + lh + 30;
  return `${card(x, y, w, h, 26)}<image href="${pc.logo}" x="${x + 32}" y="${wide ? y + (h - lh) / 2 : y + 28}" width="${lw}" height="${lh}" preserveAspectRatio="xMinYMid meet"/>
   ${t(tx, ty, 28, TXT, `Jakarta ${pc.wil.replace("Jakarta ", "")}`, 700)}
   ${phoneIcon(tx, ty + 16)}${t(tx + 30, ty + 40, 26, NAVY, pc.hp, 800)}
   ${t(tx, ty + 74, 20, SUB, `CP: ${pc.nama}`, 600)}`;
};
const steps = (y: number) => {
  const items = ["Isi formulir", "Hubungi Pengcab", "Serahkan formulir"];
  return items.map((s2, i) => {
    const x = 110 + i * 293;
    return `<circle cx="${x + 22}" cy="${y}" r="20" fill="${ORANGE}"/>${t(x + 22, y + 8, 22, NAVY, String(i + 1), 800, 'text-anchor="middle"')}${t(x + 52, y + 8, 20, TXT, s2, 600)}`;
  }).join("");
};
const s8 = slide({
  page: 8, eyebrow: "Klub belum terdaftar?",
  title: ["Daftarkan", "klub kalian."],
  sub: ["Daftarkan klub/komunitas orienteering ke Pengurus Cabang", "(Pengcab) FONI di wilayah masing-masing."],
  body: `${PENGCAB.map((pc, i) => pcCard(pc, i % 2 ? 550 : 110, 530 + Math.floor(i / 2) * 236, 420, 220)).join("")}
    ${steps(1040)}
    ${c(1112, 24, SUB, "Belum punya klub? Tetap hubungi Pengcab di wilayahmu", 500)}
    ${c(1146, 24, SUB, "untuk informasi dan arahan lebih lanjut.", 500)}
    ${c(1214, 26, EYE, "Sampai jumpa di Pra Seleksi berikutnya!", 700)}`,
});

// ---------- Story ----------
const storyBase = (inner: string, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SH}" viewBox="0 0 ${W} ${SH}"><defs>${soft}${defs}</defs>${inner}</svg>`;

// Story 1: mosaik penuh di atas, panel judul navy di bawah
const st1 = storyBase(`
  <rect width="${W}" height="${SH}" fill="${NAVY}"/>
  ${await mosaic(0, 0, W, 1290, 3, 4, [
    { c: 0, r: 0, h: 2, img: "6790", pos: "north" },
    { c: 1, r: 0, w: 2, img: "6792" },
    { c: 1, r: 1, img: "6831" },
    { c: 2, r: 1, h: 2, img: "6810" },
    { c: 0, r: 2, w: 2, img: "7095" },
    { c: 0, r: 3, img: "6789" },
    { c: 1, r: 3, img: "6911", pos: "north" },
    { c: 2, r: 3, img: "6777" },
  ], 8, 0)}
  <rect x="0" y="1040" width="${W}" height="250" fill="url(#sg)"/>
  <rect x="${540 - 380}" y="196" width="760" height="104" rx="30" fill="#fff" fill-opacity="0.96"/>${logoRow(W / 2, 218, 60, 40, 170)}
  <rect x="${540 - 165}" y="1300" width="330" height="52" rx="26" fill="${ORANGE}"/>${c(1335, 22, NAVY, "REKAP KEGIATAN", 800, 'letter-spacing="3"')}
  ${c(1446, 100, "#fff", "Pra Seleksi I", 800, 'letter-spacing="-3"')}
  ${c(1536, 84, ORANGE, "selesai!", 800, 'letter-spacing="-2"')}
  ${c(1600, 32, "#fff", `${START} atlet · 6 kelas · Labyrinth-O`, 600)}
  ${c(1642, 26, "rgba(255,255,255,0.8)", "13 Desember 2026 · Universitas Budi Luhur", 500)}
  ${support(540, 1690, 56, { center: true, dark: true })}`,
  `<linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}" stop-opacity="0"/><stop offset="1" stop-color="${NAVY}" stop-opacity="1"/></linearGradient>`);

// Story 2–3: podium lengkap (juara 1–3) per kelas, putra & putri
const juaraStory = async (title: string, list: Cls[], top: string[], bottom: string[]) => storyBase(`
  <rect width="${W}" height="${SH}" fill="${BG}"/>${contours(SH, 9)}
  ${await mosaic(110, 200, 860, 240, 3, 1, top.map((n, i) => ({ c: i, r: 0, img: n, pos: "north" })), 10, 22)}
  ${c(512, 28, EYE, "Juara 1, 2 & 3 tiap kelas", 600)}
  ${c(590, 66, TXT, title, 700, 'letter-spacing="-2"')}
  ${podiumBody(list, 636)}
  ${await mosaic(110, 1442, 860, 200, 3, 1, bottom.map((n, i) => ({ c: i, r: 0, img: n })), 10, 22)}
  ${c(1706, 25, SUB, "Selamat untuk para juara!", 600)}`);
const st2 = await juaraStory("Podium putra.", PUTRA, ["6911", "6936", "6804"], ["6765", "6811", "6825"]);
const st2b = await juaraStory("Podium putri.", PUTRI, ["6921", "6927", "6806"], ["6831", "6835", "6808"]);

// Story 3: tumpukan foto (polaroid) + ajakan cek hasil
const polaroid = async (n: string, cx: number, cy: number, w: number, h: number, rot: number, pos?: string) =>
  `<g transform="rotate(${rot} ${cx} ${cy})" filter="url(#soft)"><rect x="${cx - w / 2 - 12}" y="${cy - h / 2 - 12}" width="${w + 24}" height="${h + 24}" rx="10" fill="#fff"/>${img(await photo(src(n), w, h, pos), cx - w / 2, cy - h / 2, w, h, 6)}</g>`;
const st3 = storyBase(`
  <rect width="${W}" height="${SH}" fill="${NAVY}"/>
  <g fill="none" stroke="#fff" stroke-opacity="0.06" stroke-linejoin="round">${topoLines(W, SH, [{ x: 540, y: 1300, r: 700, rings: 11, seed: 4 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>
  <rect x="${540 - 380}" y="200" width="760" height="104" rx="30" fill="#fff"/>${logoRow(W / 2, 222, 60, 40, 170)}
  ${c(410, 30, ORANGE, "Terima kasih", 700, 'letter-spacing="1"')}
  ${c(496, 74, "#fff", "Sampai jumpa di", 800, 'letter-spacing="-2"')}
  ${c(580, 74, "#fff", "tahap berikutnya.", 800, 'letter-spacing="-2"')}
  ${await polaroid("7133", 540, 1025, 780, 440, -2)}
  ${await polaroid("6844", 215, 770, 300, 225, -7)}
  ${await polaroid("7097", 870, 780, 250, 250, 6)}
  ${await polaroid("6911", 210, 1270, 300, 225, 5, "north")}
  ${await polaroid("6849", 870, 1265, 290, 218, -5)}
  ${c(1484, 30, "#fff", "Hasil lengkap semua kelas", 700)}
  <rect x="190" y="1514" width="700" height="130" rx="30" fill="${NAVY}" fill-opacity="0.6" stroke="#fff" stroke-opacity="0.5" stroke-width="3" stroke-dasharray="14 12"/>
  ${c(1572, 24, "rgba(255,255,255,0.75)", "Tempel stiker link di sini", 600)}
  ${c(1608, 22, "rgba(255,255,255,0.5)", "fonijakarta.web.id", 500)}
  ${support(540, 1674, 56, { center: true, dark: true })}`);

// Story 5: ajakan daftar klub ke Pengcab
const st5 = storyBase(`
  <rect width="${W}" height="${SH}" fill="${BG}"/>${contours(SH, 12)}
  <rect x="${540 - 380}" y="200" width="760" height="104" rx="30" fill="#fff"/>${logoRow(W / 2, 222, 60, 40, 170)}
  ${c(430, 30, EYE, "Klub belum terdaftar?", 600)}
  ${c(520, 80, TXT, "Daftarkan", 700, 'letter-spacing="-2"')}
  ${c(610, 80, TXT, "klub kalian.", 700, 'letter-spacing="-2"')}
  ${c(676, 27, SUB, "ke Pengurus Cabang (Pengcab) FONI", 500)}
  ${c(714, 27, SUB, "di wilayah masing-masing.", 500)}
  ${PENGCAB.map((pc, i) => pcCard(pc, 110, 770 + i * 200, 860, 176, true)).join("")}
  ${c(1600, 25, SUB, "Belum punya klub? Tetap hubungi Pengcab wilayahmu.", 500)}`);

const outputs: [string, string, number][] = [
  ["feed-1-cover", s1, H], ["feed-2-angka", s2, H], ["feed-3-podium-putra", s3, H], ["feed-4-podium-putri", s4, H],
  ["feed-5-lintasan", s5, H], ["feed-6-luar-lintasan", s6, H], ["feed-7-terima-kasih", s7, H], ["feed-8-daftar-klub", s8, H],
  ["story-1-selesai", st1, SH], ["story-2-juara-putra", st2, SH], ["story-3-juara-putri", st2b, SH], ["story-4-hasil", st3, SH], ["story-5-daftar-klub", st5, SH],
];
for (const [name, svg] of outputs) {
  const file = `${OUT}/${name}.jpg`;
  await sharp(Buffer.from(svg), { density: 144 }).resize(W).jpeg({ quality: 90, mozjpeg: true }).toFile(file);
  console.log(file.padEnd(56), `${Math.round(statSync(file).size / 1024)} KB`);
}

// ---------- Website: slide beranda 21:9, cover event & berita 16:9, infografis podium untuk isi berita ----------
const WEB = `${OUT}/web`;
mkdirSync(WEB, { recursive: true });
/** Latar kolase penuh (tanpa sudut) + lapisan gelap tipis. */
const bgMosaic = async (w: number, h: number, cols: number, rows: number, cells: Cell[]) =>
  `${await mosaic(0, 0, w, h, cols, rows, cells, 8, 0)}<rect width="${w}" height="${h}" fill="${NAVY}" fill-opacity="0.28"/>`;
/** Panel navy di tengah (cx, top): logo, label, judul 2 baris, info, dukungan Budi Luhur. Tinggi 660, lebar pw. */
const panel = (cx: number, top: number, pw: number, o: { pill: string; t1: string; t2: string; line: string; date: string }) => `
  <g filter="url(#soft)"><rect x="${cx - pw / 2}" y="${top}" width="${pw}" height="660" rx="36" fill="${NAVY}" fill-opacity="0.95"/></g>
  <rect x="${cx - 400}" y="${top + 40}" width="800" height="100" rx="28" fill="#fff"/>${logoRow(cx, top + 60, 60, 40, 170)}
  <rect x="${cx - 165}" y="${top + 172}" width="330" height="50" rx="25" fill="${ORANGE}"/>${t(cx, top + 206, 22, NAVY, o.pill, 800, 'text-anchor="middle" letter-spacing="3"')}
  ${t(cx, top + 318, 92, "#fff", o.t1, 800, 'text-anchor="middle" letter-spacing="-3"')}
  ${t(cx, top + 408, 80, ORANGE, o.t2, 800, 'text-anchor="middle" letter-spacing="-2"')}
  ${t(cx, top + 470, 30, "#fff", o.line, 600, 'text-anchor="middle"')}
  ${t(cx, top + 512, 25, "rgba(255,255,255,0.8)", o.date, 500, 'text-anchor="middle"')}
  ${support(cx, top + 552, 56, { center: true, dark: true })}`;
const svgWrap = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${soft}</defs>${inner}</svg>`;
const INFO = { line: `${START} atlet · ${CLUBS} klub · 6 kelas · Labyrinth-O`, date: "Minggu, 13 Desember 2026 · Universitas Budi Luhur" };

// Slide beranda 21:9 (2100×900): area aman ponsel x 470–1630 → panel 1100 di tengah
const hero = svgWrap(2100, 900, `${await bgMosaic(2100, 900, 6, 2, [
  { c: 0, r: 0, h: 2, img: "6790", pos: "north" }, { c: 1, r: 0, img: "6810" }, { c: 1, r: 1, img: "6831" },
  { c: 2, r: 0, w: 2, img: "7095" }, { c: 2, r: 1, w: 2, img: "6825" },
  { c: 4, r: 0, img: "6792" }, { c: 4, r: 1, img: "6911", pos: "north" }, { c: 5, r: 0, h: 2, img: "6789" },
])}${panel(1050, 120, 1100, { pill: "REKAP KEGIATAN", t1: "Pra Seleksi I", t2: "telah selesai.", ...INFO })}`);

// Cover event 16:9 (1920×1080): area aman y 18–82% & x 22–78% (dipakai juga untuk berita) → panel 1060 × 660
const coverEvent = svgWrap(1920, 1080, `${await bgMosaic(1920, 1080, 5, 2, [
  { c: 0, r: 0, h: 2, img: "6790", pos: "north" }, { c: 1, r: 0, w: 2, img: "7095" }, { c: 1, r: 1, img: "6810" }, { c: 2, r: 1, img: "6831" },
  { c: 3, r: 0, img: "6792" }, { c: 3, r: 1, img: "6835" }, { c: 4, r: 0, h: 2, img: "6789" },
])}${panel(960, 210, 1060, { pill: "REKAP KEGIATAN", t1: "Pra Seleksi I", t2: "telah selesai.", ...INFO })}`);

const coverBerita = svgWrap(1920, 1080, `${await bgMosaic(1920, 1080, 5, 2, [
  { c: 0, r: 0, h: 2, img: "6777" }, { c: 1, r: 0, w: 2, img: "7133" }, { c: 1, r: 1, img: "6869" }, { c: 2, r: 1, img: "6911", pos: "north" },
  { c: 3, r: 0, img: "6921", pos: "north" }, { c: 3, r: 1, img: "6948" }, { c: 4, r: 0, h: 2, img: "6806" },
])}${panel(960, 210, 1060, { pill: "BERITA", t1: "Pra Seleksi I", t2: "tuntas digelar.", ...INFO })}`);

// Infografis podium 16:9 untuk isi berita: kiri judul + 2 foto, kanan 3 kartu kelas
const infoPodium = async (title: string, list: Cls[], fotos: [string, string?][]) => svgWrap(1920, 1080, `
  <rect width="1920" height="1080" fill="${BG}"/>
  <g fill="none" stroke="${NAVY}" stroke-opacity="0.05" stroke-linejoin="round">${topoLines(1920, 1080, [{ x: 500, y: 700, r: 700, rings: 10, seed: 6 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>
  ${logoRow(400, 80, 52, 34, 150)}
  ${t(90, 248, 28, EYE, "Pra Seleksi I · Juara 1, 2 & 3", 600)}
  ${t(86, 340, 84, TXT, title, 700, 'letter-spacing="-2.5"')}
  ${t(90, 392, 25, SUB, "Minggu, 13 Desember 2026 · Labyrinth-O", 500)}
  ${await mosaic(90, 430, 620, 520, 2, 2, [{ c: 0, r: 0, w: 2, img: fotos[0][0], pos: fotos[0][1] }, { c: 0, r: 1, img: fotos[1][0], pos: fotos[1][1] }, { c: 1, r: 1, img: fotos[2][0], pos: fotos[2][1] }], 10, 22)}
  ${podiumBody(list, (1080 - list.reduce((s, k) => s + 58 + k.podium.length * 66 + 12, 0) - 14 * (list.length - 1)) / 2, 790, 1040)}`);

// Slide beranda 21:9: ajakan daftar klub (isi di area aman ponsel x 470–1630, kolase foto di sisi kiri & kanan)
const heroKlub = svgWrap(2100, 900, `
  <rect width="2100" height="900" fill="${BG}"/>
  <g fill="none" stroke="${NAVY}" stroke-opacity="0.05" stroke-linejoin="round">${topoLines(2100, 900, [{ x: 1050, y: 520, r: 700, rings: 10, seed: 12 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>
  ${await mosaic(24, 24, 410, 852, 2, 3, [{ c: 0, r: 0, w: 2, img: "6841" }, { c: 0, r: 1, img: "6844" }, { c: 1, r: 1, img: "7097" }, { c: 0, r: 2, w: 2, img: "6849" }], 10, 22)}
  ${await mosaic(1666, 24, 410, 852, 2, 3, [{ c: 0, r: 0, w: 2, img: "6869" }, { c: 0, r: 1, img: "6858" }, { c: 1, r: 1, img: "6903" }, { c: 0, r: 2, w: 2, img: "6948" }], 10, 22)}
  ${logoRow(1050, 56, 58, 40, 170)}
  ${t(1050, 196, 28, EYE, "Klub belum terdaftar?", 600, 'text-anchor="middle"')}
  ${t(1050, 276, 76, TXT, "Daftarkan klub kalian.", 700, 'text-anchor="middle" letter-spacing="-2"')}
  ${t(1050, 326, 26, SUB, "ke Pengurus Cabang (Pengcab) FONI di wilayah masing-masing.", 500, 'text-anchor="middle"')}
  ${PENGCAB.map((pc, i) => pcCard(pc, i % 2 ? 1060 : 480, 370 + Math.floor(i / 2) * 168, 560, 150, true)).join("")}
  ${t(1050, 748, 25, SUB, "Belum punya klub? Tetap hubungi Pengcab di wilayahmu untuk informasi lebih lanjut.", 500, 'text-anchor="middle"')}`);

const webOut: [string, string, number][] = [
  ["slide-beranda-daftar-klub-21x9", heroKlub, 2100],
  ["slide-beranda-21x9", hero, 2100], ["cover-event-16x9", coverEvent, 1920], ["cover-berita-16x9", coverBerita, 1920],
  ["berita-podium-putra-16x9", await infoPodium("Podium putra.", PUTRA, [["6911", "north"], ["6765"], ["6792"]]), 1920],
  ["berita-podium-putri-16x9", await infoPodium("Podium putri.", PUTRI, [["6921", "north"], ["6831"], ["6806"]]), 1920],
];
for (const [name, svg, w] of webOut) {
  const file = `${WEB}/${name}.jpg`;
  await sharp(Buffer.from(svg), { density: 144 }).resize(w).jpeg({ quality: 84, mozjpeg: true }).toFile(file);
  console.log(file.padEnd(64), `${Math.round(statSync(file).size / 1024)} KB`);
}
