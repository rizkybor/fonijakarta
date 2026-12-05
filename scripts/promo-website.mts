/**
 * Konten promosi website baru FONI DKI Jakarta (tanpa menyebut panel pengelola).
 * Keluaran: assets/promo/ (gitignored)
 *  - story-instagram.png (1080×1920), story-whatsapp.png (1080×1920, dengan QR)
 *  - feed-1 … feed-5 (1080×1350)
 * Jalankan: npx tsx scripts/promo-website.mts   (butuh assets/promo/_shots dari tangkapan layar halaman publik)
 */
import sharp from "sharp";
import QRCode from "qrcode";
import { readFileSync, mkdirSync, statSync } from "node:fs";
import { topoLines } from "../src/lib/topo";

const OUT = "assets/promo", SHOTS = `${OUT}/_shots`;
mkdirSync(OUT, { recursive: true });
const NAVY = "#080859", ORANGE = "#faae47", MAGENTA = "#e0399b", INK = "#0f172a", MUTED = "#64748b", LINE = "#e2e8f0", SOFT = "#f8fafc";
const URL_TXT = "fonijakarta.web.id", SITE = "https://www.fonijakarta.web.id";
const FONT = `font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const lines = (x: number, y: number, size: number, fill: string, arr: string[], lh: number, weight = 500, extra = "") => arr.map((l, i) => t(x, y + i * lh, size, fill, l, weight, extra)).join("");
const dataUri = (buf: Buffer, type = "image/png") => `data:${type};base64,${buf.toString("base64")}`;

/** Logo FONI DKI dipangkas ke area logo (PNG persegi berpadding). */
const logo = dataUri(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(920).png().toBuffer());
const logoW = dataUri(await sharp("public/logo/logofonidkiwhite.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(920).png().toBuffer());

/** Potongan tangkapan layar asli (halaman publik). */
const crop = async (file: string, box: { left: number; top: number; width: number; height: number }, width: number) =>
  dataUri(await sharp(`${SHOTS}/${file}`).extract(box).resize(width).jpeg({ quality: 88 }).toBuffer(), "image/jpeg");
const petaCard = await crop("maps-d.png", { left: 1057, top: 559, width: 798, height: 1075 }, 798);
const beritaPage = await crop("berita-d.png", { left: 0, top: 0, width: 2880, height: 1800 }, 1600);

/** Kontur topografi (tidak bersilangan) sebagai latar. */
const contours = (w: number, h: number, peaks: { x: number; y: number; r: number; rings: number; seed: number }[], color = NAVY, op = 0.06) =>
  `<g fill="none" stroke="${color}" stroke-opacity="${op}" stroke-linejoin="round">${topoLines(w, h, peaks).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.6 : 1.4}"/>`).join("")}</g>`;
/** Lintasan orienteering magenta: start, kontrol bernomor, finish. */
function course(pts: [number, number][], r = 26, sw = 5, op = 0.9, halo = "#ffffff", side: "auto" | "left" = "auto") {
  const [s, ...rest] = pts; const f = rest.pop()!;
  const trim = (a: [number, number], b: [number, number], ra: number, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return `<line x1="${a[0] + (dx / d) * ra}" y1="${a[1] + (dy / d) * ra}" x2="${b[0] - (dx / d) * rb}" y2="${b[1] - (dy / d) * rb}"/>`; };
  // Start: segitiga sama sisi (lebih besar) mengarah ke kontrol pertama; leg berangkat tepat dari ujungnya.
  const SR = r * 1.55, FI = r * 1.15, FO = r * 1.7;
  const first = rest[0] ?? f, ang = Math.atan2(first[1] - s[1], first[0] - s[0]);
  const tri = [0, 1, 2].map((k) => { const a = ang + (k * 2 * Math.PI) / 3; return `${(s[0] + Math.cos(a) * SR).toFixed(1)} ${(s[1] + Math.sin(a) * SR).toFixed(1)}`; });
  const legs = pts.slice(0, -1).map((p, i) => trim(p, pts[i + 1], i === 0 ? SR : r, i === pts.length - 2 ? FO : r)).join("");
  return `<g fill="none" stroke="${MAGENTA}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}">${legs}<path d="M${tri[0]} L${tri[1]} L${tri[2]} Z"/>${rest.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}<circle cx="${f[0]}" cy="${f[1]}" r="${FI}"/><circle cx="${f[0]}" cy="${f[1]}" r="${FO}"/></g>`
    + rest.map(([x, y], i) => {
      // Nomor kontrol di sisi luar sudut antara leg masuk & keluar, agar tidak tertimpa garis
      const prev = pts[i], next = pts[i + 2];
      const unit = (a: [number, number]) => { const dx = a[0] - x, dy = a[1] - y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
      const [ax, ay] = unit(prev), [bx, by] = unit(next);
      let dx = -(ax + bx), dy = -(ay + by); const len = Math.hypot(dx, dy);
      if (side === "left") { dx = -1; dy = 0; } else
      if (len < 0.35) { dx = -(by - ay); dy = bx - ax; if (dy > 0) { dx = -dx; dy = -dy; } } // hampir lurus: di sisi atas
      const d = Math.hypot(dx, dy) || 1, off = r + r * 0.95;
      const lx = x + (dx / d) * off, ly = y + (dy / d) * off;
      return `<text x="${lx}" y="${ly}" font-size="${r * 1.05}" fill="${MAGENTA}" ${FONT} font-weight="800" text-anchor="middle" dominant-baseline="central" stroke="${halo}" stroke-width="${r * 0.32}" stroke-linejoin="round" paint-order="stroke">${i + 1}</text>`;
    }).join("");
}
const flag = (x: number, y: number, s = 30) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.14}" fill="#fff" stroke="${NAVY}" stroke-opacity="0.2"/><path d="M${x + s} ${y + s * 0.12} V${y + s * 0.86} a${s * 0.14} ${s * 0.14} 0 0 1 -${s * 0.14} ${s * 0.14} H${x} Z" fill="${ORANGE}"/>`;
const shadow = `<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="24" stdDeviation="26" flood-color="${NAVY}" flood-opacity="0.18"/></filter>`;
const clip = (id: string, x: number, y: number, w: number, h: number, r: number) => `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>`;

/** Bingkai ponsel berisi gambar (dipotong rapi). */
function phone(x: number, y: number, w: number, h: number, img: string, id: string) {
  const r = w * 0.13, pad = w * 0.035;
  return `<g filter="url(#sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${INK}"/></g>
    <defs>${clip(id, x + pad, y + pad, w - 2 * pad, h - 2 * pad, r - pad)}</defs>
    <rect x="${x + pad}" y="${y + pad}" width="${w - 2 * pad}" height="${h - 2 * pad}" rx="${r - pad}" fill="#fff"/>
    <image href="${img}" x="${x + pad}" y="${y + pad}" width="${w - 2 * pad}" height="${h - 2 * pad}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${id})"/>
    <rect x="${x + w / 2 - w * 0.16}" y="${y + pad + 14}" width="${w * 0.32}" height="${w * 0.075}" rx="${w * 0.037}" fill="${INK}"/>`;
}
/** Bingkai jendela peramban. */
function browser(x: number, y: number, w: number, h: number, img: string, id: string) {
  const bar = 46;
  return `<g filter="url(#sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#fff" stroke="${LINE}"/></g>
    <defs>${clip(id, x, y + bar, w, h - bar, 0)}</defs>
    <path d="M${x + 20} ${y} H${x + w - 20} a20 20 0 0 1 20 20 V${y + bar} H${x} V${y + 20} a20 20 0 0 1 20 -20 Z" fill="${SOFT}"/>
    <rect x="${x}" y="${y + bar}" width="${w}" height="1" fill="${LINE}"/>
    ${[0, 1, 2].map((i) => `<circle cx="${x + 26 + i * 20}" cy="${y + 23}" r="6" fill="${["#fca5a5", "#fde68a", "#86efac"][i]}"/>`).join("")}
    <rect x="${x + 100}" y="${y + 11}" width="${w - 140}" height="24" rx="12" fill="#fff" stroke="${LINE}"/>${t(x + 118, y + 28, 14, MUTED, URL_TXT)}
    <image href="${img}" x="${x}" y="${y + bar}" width="${w}" height="${h - bar}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${id})"/>`;
}
const header = (dark = false) => `<image href="${dark ? logoW : logo}" x="72" y="64" width="190" height="83"/>
  <rect x="282" y="72" width="2" height="66" fill="${dark ? "rgba(255,255,255,0.25)" : LINE}"/>
  ${t(304, 102, 26, dark ? "#fff" : NAVY, "FONI DKI Jakarta", 700)}${t(304, 132, 17, dark ? "rgba(255,255,255,0.65)" : MUTED, "Federasi Orienteering Nasional Indonesia")}`;
const pill = (x: number, y: number, text: string, bg: string, fg: string, size = 18) => {
  const w = text.length * (size * 0.68 + 1.5) + 46; // huruf kapital tebal + letter-spacing
  return `<rect x="${x}" y="${y}" width="${w}" height="${size * 2.1}" rx="${size * 1.05}" fill="${bg}"/>${t(x + 22, y + size * 1.42, size, fg, text, 700, 'letter-spacing="1.5"')}`;
};
const TOTAL = 6;
/** Lintasan bersambung di seluruh carousel (koordinat global: slide i = x + i*1080). Start di slide 1, finish di slide 6. */
const G = (i: number, x: number, y: number): [number, number] => [i * 1080 + x, y];
const CAROUSEL_COURSE: [number, number][] = [
  // zig-zag: kontrol tinggi & rendah bergantian, disesuaikan batas bawah konten tiap slide
  G(0, 180, 930), G(0, 470, 1110), G(0, 770, 990),
  G(1, 430, 1280), G(1, 800, 1210),
  G(2, 430, 1282), G(2, 800, 1218),
  G(3, 430, 1282), G(3, 800, 1160),
  G(4, 430, 1282), G(4, 800, 1218),
  G(5, 760, 1255),
];
/** Potongan lintasan untuk slide ke-n (1-based). */
const courseSlice = (n: number) => `<g transform="translate(${-(n - 1) * 1080} 0)">${course(CAROUSEL_COURSE, 22, 5, 0.9, n === 1 ? NAVY : "#ffffff")}</g>`;
const feedFooter = (n: number) => `${t(72, 1290, 30, NAVY, URL_TXT, 700)}${t(1008, 1290, 18, MUTED, `${n} / ${TOTAL}`, 500, 'text-anchor="end"')}`;
const svg = (w: number, h: number, body: string, bg = "#fff") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${shadow}</defs><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`;
const check = (x: number, y: number, title: string, sub: string) =>
  `<circle cx="${x + 15}" cy="${y - 8}" r="15" fill="${NAVY}"/><path d="M${x + 8} ${y - 8} l5 5 l9 -10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
   ${t(x + 46, y, 26, INK, title, 700)}${t(x + 46, y + 32, 19, MUTED, sub)}`;

/** Bungkus teks per baris berdasarkan perkiraan lebar karakter. */
const wrap = (text: string, maxW: number, size: number) => {
  const per = Math.floor(maxW / (size * 0.53)); const out: string[] = []; let line = "";
  for (const w of text.split(" ")) { if ((line + " " + w).trim().length > per) { out.push(line.trim()); line = w; } else line += " " + w; }
  if (line.trim()) out.push(line.trim());
  return out;
};
/** Kotak info "cara": aksen oranye, bendera kontrol, label, judul, isi. */
function infoBox(x: number, y: number, w: number, label: string, title: string, body: string, size = 21) {
  const titleLines = wrap(title, w - 96, 24), bodyLines = wrap(body, w - 96, size);
  const h = 58 + titleLines.length * 30 + 10 + bodyLines.length * (size + 9) + 22;
  return { h, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#fff8ec" stroke="#fde3b0"/>
    <rect x="${x}" y="${y + 18}" width="5" height="${h - 36}" rx="2.5" fill="${ORANGE}"/>
    ${flag(x + 26, y + 24, 30)}${t(x + 72, y + 45, 15, "#b45309", label, 800, 'letter-spacing="2.5"')}
    ${lines(x + 72, y + 84, 24, INK, titleLines, 30, 800)}
    ${lines(x + 72, y + 84 + titleLines.length * 30 + 6, size, "#475569", bodyLines, size + 9)}` };
}
const box3 = infoBox(72, 900, 520, "CARA MENDAFTAR", "Daftarkan klub Anda", "Hubungi Pengurus Cabang FONI sesuai domisili klub. Pengurus Cabang akan membantu proses pendaftaran klub ke FONI DKI Jakarta.");
const box4 = infoBox(72, 900, 430, "BUTUH PETA?", "Peta & desain lintasan", "Hubungi Bidang Pemetaan & Desain Lintasan FONI Pengprov DKI Jakarta.");
const box5 = infoBox(72, 996, 936, "INFO KEGIATAN", "Ingin ikut atau mengadakan kegiatan?", "Hubungi Pengurus Cabang sesuai domisili klub atau Humas Pengprov DKI Jakarta.", 20);
if (box3.h > 270 || box4.h > 270 || 996 + box5.h > 1160) console.warn("Kotak info terlalu tinggi:", box3.h, box4.h, box5.h);

// ---------- Ilustrasi kalender (tanpa nama acara fiktif) ----------
function calendar(x: number, y: number, w: number, ch = 92, legend = false) {
  const cw = w / 7, rows = 5, h = 110 + rows * ch + (legend ? 50 : 0);
  const legendRow = legend ? [["Kompetisi", MAGENTA], ["Latihan", "#10b981"], ["Workshop", "#f59e0b"], ["Rapat", "#0ea5e9"], ["Pendaftaran", "#8b5cf6"]]
    .map(([l, c], i) => `<circle cx="${x + 32 + i * 180}" cy="${y + 110 + rows * ch + 26}" r="7" fill="${c}"/>${t(x + 46 + i * 180, y + 110 + rows * ch + 32, 18, MUTED, l)}`).join("") : "";
  const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const bars: [number, number, number, string][] = [[0, 2, 3, MAGENTA], [1, 0, 1, "#10b981"], [1, 5, 1, "#10b981"], [2, 3, 1, "#0ea5e9"], [3, 1, 3, "#8b5cf6"], [3, 6, 1, "#10b981"], [4, 4, 1, "#f59e0b"]];
  return `<g filter="url(#sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#fff" stroke="${LINE}"/></g>
    ${t(x + 28, y + 52, 34, INK, "Desember", 800)}${t(x + 228, y + 52, 34, MUTED, "2026", 300)}
    <rect x="${x + w - 196}" y="${y + 24}" width="168" height="36" rx="10" fill="#fff" stroke="${LINE}"/>${t(x + w - 112, y + 48, 15, INK, "‹   Hari ini   ›", 600, 'text-anchor="middle"')}
    ${days.map((d, i) => t(x + cw * i + cw - 12, y + 96, 15, i >= 5 ? MUTED : INK, d, 600, 'text-anchor="end"')).join("")}
    <rect x="${x}" y="${y + 108}" width="${w}" height="1" fill="${LINE}"/>
    ${Array.from({ length: rows }, (_, r) => Array.from({ length: 7 }, (_, c) => {
      const n = r * 7 + c - 0; const day = n < 1 ? 30 + n : n > 31 ? n - 31 : n;
      const cx = x + cw * c, cy = y + 110 + r * ch, today = n === 1;
      return `${c >= 5 ? `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${SOFT}"/>` : ""}<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="none" stroke="${LINE}" stroke-width="0.8"/>
        ${today ? `<circle cx="${cx + cw - 24}" cy="${cy + 24}" r="16" fill="${ORANGE}"/>` : ""}${t(cx + cw - 24, cy + 30, 16, today ? NAVY : n < 1 || n > 31 ? "#cbd5e1" : INK, String(day), today ? 800 : 500, 'text-anchor="middle"')}`;
    }).join("")).join("")}
    ${bars.map(([r, c, span, col]) => `<rect x="${x + cw * c + 6}" y="${y + 110 + r * ch + ch * 0.54}" width="${cw * span - 12}" height="${Math.min(22, ch * 0.28)}" rx="6" fill="${col}" fill-opacity="0.16"/><rect x="${x + cw * c + 6}" y="${y + 110 + r * ch + ch * 0.54}" width="5" height="${Math.min(22, ch * 0.28)}" rx="2.5" fill="${col}"/><rect x="${x + cw * c + 18}" y="${y + 110 + r * ch + ch * 0.54 + Math.min(22, ch * 0.28) / 2 - 3}" width="${Math.max(20, cw * span - 48)}" height="6" rx="3" fill="${col}" fill-opacity="0.55"/>`).join("")}${legendRow}`;
}

// ---------- Feed (1080×1350) ----------
const F = (n: number, body: string) => svg(1080, 1350, `${body}${courseSlice(n)}${feedFooter(n)}`);

// ---------- Layar klub contoh (fiktif: "Team No Name", foto & data dummy) ----------
const avatar = dataUri(readFileSync("public/image/avatar-default.svg"), "image/svg+xml");
/** Foto dummy: pemandangan taman bergaya foto (bukan foto asli). */
const dummyPhoto = dataUri(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="780" height="360">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc9ee"/><stop offset="1" stop-color="#e6f1fa"/></linearGradient>
  <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb069"/><stop offset="1" stop-color="#4f8a3a"/></linearGradient></defs>
  <rect width="780" height="360" fill="url(#sky)"/>
  <path d="M0 210 Q130 150 260 190 T520 175 T780 195 V360 H0 Z" fill="#8fbf7a"/>
  <path d="M0 250 Q200 215 390 240 T780 235 V360 H0 Z" fill="url(#grass)"/>
  ${[[70,190,46],[150,175,58],[600,180,52],[690,170,64],[520,195,40]].map(([x,y,r]) => `<rect x="${x-5}" y="${y}" width="10" height="${r}" fill="#5b4636"/><circle cx="${x}" cy="${y}" r="${r*0.75}" fill="#3f7a35"/><circle cx="${x-r*0.3}" cy="${y+8}" r="${r*0.5}" fill="#4d8c40"/>`).join("")}
  <path d="M250 360 C320 300 430 290 470 250 S560 225 600 230" fill="none" stroke="#e9d8b4" stroke-width="26" stroke-linecap="round"/>
  <g transform="translate(340 238)"><rect x="-14" y="-14" width="28" height="28" fill="#fff" stroke="#333" stroke-width="1"/><path d="M14 -14 V14 H-14 Z" fill="${ORANGE}"/><rect x="-1.5" y="14" width="3" height="40" fill="#444"/></g>
  ${[[420,262,1],[465,250,-1]].map(([x,y,d]) => `<g transform="translate(${x} ${y}) scale(${d} 1)"><circle cx="0" cy="-46" r="9" fill="#3b2a20"/><path d="M-8 -36 L8 -36 L10 -6 L-10 -6 Z" fill="${d>0?"#e0399b":"#2563eb"}"/><path d="M-8 -6 L-18 22 M8 -6 L16 22 M-8 -30 L-22 -14 M8 -30 L22 -20" stroke="#3b2a20" stroke-width="6" stroke-linecap="round"/></g>`).join("")}
  <rect width="780" height="360" fill="#000" opacity="0.05"/>
</svg>`)).jpeg({ quality: 86 }).toBuffer(), "image/jpeg");

async function clubScreen() {
  const W = 780, H = 1458, x0 = 48;
  const chip = (x: number, y: number, txt: string, bg: string, fg: string, w: number) => `<rect x="${x}" y="${y}" width="${w}" height="50" rx="25" fill="${bg}"/>${t(x + 24, y + 33, 22, fg, txt, 700, 'letter-spacing="1"')}`;
  const stat = (x: number, n: string, l: string, icon: string) => `<rect x="${x}" y="1010" width="174" height="176" rx="32" fill="#fff" stroke="${LINE}" stroke-width="2"/>${t(x + 87, 1062, 30, ORANGE, icon, 700, 'text-anchor="middle"')}${t(x + 87, 1122, 46, INK, n, 800, 'text-anchor="middle"')}${t(x + 87, 1160, 19, MUTED, l, 700, 'text-anchor="middle" letter-spacing="2"')}`;
  const body = `<rect width="${W}" height="${H}" fill="#f8fafc"/>
    <rect width="${W}" height="184" fill="#fff"/>
    <image href="${logo}" x="${x0 + 8}" y="56" width="180" height="78"/>
    <rect x="${W - 134}" y="46" width="86" height="86" rx="22" fill="#fff" stroke="${LINE}" stroke-width="2"/>${flag(W - 109, 71, 36)}
    <image href="${dummyPhoto}" x="0" y="184" width="${W}" height="360" preserveAspectRatio="xMidYMid slice"/>
    <rect x="${x0}" y="214" width="290" height="56" rx="28" fill="#000" fill-opacity="0.32"/>${t(x0 + 30, 251, 22, "#fff", "←  SEMUA KLUB", 700, 'letter-spacing="2"')}
    <rect x="0" y="544" width="${W}" height="${H - 544}" fill="#fff"/>
    <g filter="url(#sh)"><rect x="${x0}" y="456" width="160" height="160" rx="30" fill="#fff"/></g>
    <rect x="${x0 + 22}" y="478" width="116" height="116" rx="20" fill="${NAVY}"/>${t(x0 + 80, 552, 42, ORANGE, "TNN", 900, 'text-anchor="middle"')}
    ${chip(x0, 650, "◎  JAKARTA SELATAN", "#f1f5f9", "#334155", 330)}${chip(x0 + 346, 650, "✓  Klub terdaftar resmi", "#ecfdf5", "#047857", 330)}
    ${t(x0, 780, 72, INK, "TEAM NO NAME", 900, 'letter-spacing="-2"')}
    ${lines(x0, 852, 27, MUTED, ["Klub orienteering anggota FONI Pengprov DKI", "Jakarta wilayah Jakarta Selatan."], 42)}
    ${stat(x0, "12", "ATLET", "◍")}${stat(x0 + 192, "7", "PUTRA", "♂")}${stat(x0 + 384, "5", "PUTRI", "♀")}
    ${t(x0, 1262, 20, "#94a3b8", "BAGIKAN", 700, 'letter-spacing="3"')}
    <rect x="${x0 + 132}" y="1222" width="222" height="64" rx="32" fill="#fff" stroke="${LINE}" stroke-width="2"/>${t(x0 + 243, 1264, 24, INK, "WhatsApp", 700, 'text-anchor="middle"')}
    <rect x="${x0 + 370}" y="1222" width="240" height="64" rx="32" fill="#fff" stroke="${LINE}" stroke-width="2"/>${t(x0 + 490, 1264, 24, INK, "Salin tautan", 700, 'text-anchor="middle"')}
    <rect x="0" y="1320" width="${W}" height="${H - 1320}" fill="#f8fafc"/>
    <rect x="${x0}" y="1352" width="${W - 2 * x0}" height="200" rx="32" fill="#fff" stroke="${LINE}" stroke-width="2"/>
    ${t(x0 + 40, 1404, 20, "#94a3b8", "DAFTAR ATLET", 700, 'letter-spacing="3"')}
    <image href="${avatar}" x="${x0 + 40}" y="1424" width="60" height="60"/>${t(x0 + 120, 1462, 26, INK, "Atlet Contoh", 700)}
    <rect x="${W - x0 - 130}" y="1436" width="90" height="38" rx="10" fill="#eef2f7"/>${t(W - x0 - 85, 1462, 20, NAVY, "M21", 800, 'text-anchor="middle"')}`;
  return dataUri(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${shadow}</defs>${body}</svg>`), { density: 144 }).resize(W).jpeg({ quality: 88 }).toBuffer(), "image/jpeg");
}
const klubHead = await clubScreen();

const qrSvg = async (size: number, color = NAVY) => {
  const s = await QRCode.toString(SITE, { type: "svg", margin: 0, color: { dark: color, light: "#00000000" }, errorCorrectionLevel: "M" });
  return dataUri(Buffer.from(s), "image/svg+xml") + `#${size}`;
};

// ---------- Feed (1080×1350) bergaya Apple, selaras dengan story-instagram ----------
const FSF = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const FW = 1080, FH = 1350, F_BG = "#f5f5f7", F_TXT = "#1d1d1f", F_SUB = "#6e6e73", F_LINK = "#0b57d0", F_EYE = "#bf4800";
const fc = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") =>
  `<text x="540" y="${y}" font-size="${size}" fill="${fill}" ${FSF} font-weight="${weight}" text-anchor="middle" ${extra}>${esc(s)}</text>`;
const softF = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="36" stdDeviation="40" flood-color="#000" flood-opacity="0.13"/></filter>`;
/** Kerangka feed: logo, label, judul 2 baris, subjudul, baris tautan biru, visual di bawah (boleh melewati tepi bawah). */
function apple(o: { eyebrow: string; title: [string, string]; sub: string[]; link: string[]; visual: string; page: number }) {
  const subY = 478, linkY = subY + o.sub.length * 44 + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}"><defs>${shadow}${softF}</defs>
    <rect width="${FW}" height="${FH}" fill="${F_BG}"/>
    <image href="${logo}" x="${FW / 2 - 80}" y="62" width="160" height="70"/>
    ${t(1008, 100, 20, "#a1a1a6", `${o.page} / ${TOTAL}`, 500, 'text-anchor="end"')}
    ${fc(232, 30, F_EYE, o.eyebrow, 600)}
    ${fc(320, 80, F_TXT, o.title[0], 700, 'letter-spacing="-2"')}
    ${fc(408, 80, F_TXT, o.title[1], 700, 'letter-spacing="-2"')}
    ${o.sub.map((l, i) => fc(subY + i * 44, 30, F_SUB, l, 500)).join("")}
    ${o.link.map((l, i) => fc(linkY + i * 38, 28, F_LINK, l, 500)).join("")}
    ${o.visual}
  </svg>`;
}
/** Ponsel bergaya story (bezel gelap, layar klub). */
function applePhone(x: number, y: number, w: number, img: string, id: string) {
  const h = Math.round(w * 0.07 + (w * 0.93) * 1458 / 780), r = w * 0.13, pad = w * 0.03;
  return `<g filter="url(#soft)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#1d1d1f"/></g>
    <defs>${clip(id, x + pad, y + pad, w - 2 * pad, h - 2 * pad, r - pad)}</defs>
    <image href="${img}" x="${x + pad}" y="${y + pad}" width="${w - 2 * pad}" height="${h - 2 * pad}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${id})"/>
    <rect x="${x + w / 2 - w * 0.15}" y="${y + pad + 14}" width="${w * 0.3}" height="${w * 0.07}" rx="${w * 0.035}" fill="#1d1d1f"/>`;
}
/** Jendela peramban dengan bayangan lembut. */
const appleBrowser = (x: number, y: number, w: number, h: number, img: string, id: string) =>
  browser(x, y, w, h, img, id).replace('filter="url(#sh)"', 'filter="url(#soft)"');

const feed0 = apple({
  page: 1, eyebrow: "Baru",
  title: ["Website FONI", "DKI Jakarta."],
  sub: ["Satu peta, seribu sinergi untuk", "orienteering Jakarta."],
  link: ["Geser untuk mengenal fiturnya ›"],
  visual: `${appleBrowser(70, 720, 760, 720, beritaPage, "f0b")}${applePhone(690, 790, 320, klubHead, "f0p")}`,
});

const feed1 = apple({
  page: 2, eyebrow: "Satu alamat",
  title: ["Semua tentang", "orienteering Jakarta."],
  sub: ["Berita, event, galeri, peta, dan direktori klub", "kini hadir di satu website."],
  link: ["Baca kabar terbaru di Berita ›"],
  visual: appleBrowser(90, 690, 900, 760, beritaPage, "f1b"),
});

const feed2 = apple({
  page: 3, eyebrow: "Keanggotaan",
  title: ["Kenali klub di", "setiap wilayah."],
  sub: ["Profil klub, daftar atlet dengan IOF ID,", "dan tenaga ahli. Mudah dibagikan."],
  link: ["Daftarkan klub melalui Pengurus Cabang domisili ›"],
  visual: applePhone(320, 690, 440, klubHead, "f2p"),
});

const PC_W = 560, PC_H = Math.round(PC_W * 1075 / 798);
const feed3 = apple({
  page: 4, eyebrow: "Galeri Peta",
  title: ["Peta orienteering,", "per wilayah."],
  sub: ["Status peta terbaru, riwayat mapper,", "dan permintaan akses dalam satu kartu."],
  link: ["Butuh peta? Hubungi Bidang Pemetaan", "& Desain Lintasan Pengprov ›"],
  visual: `<g filter="url(#soft)"><rect x="${540 - PC_W / 2}" y="726" width="${PC_W}" height="${PC_H}" rx="28" fill="#fff"/></g>
    <defs>${clip("f3c", 540 - PC_W / 2, 726, PC_W, PC_H, 28)}</defs><image href="${petaCard}" x="${540 - PC_W / 2}" y="726" width="${PC_W}" height="${PC_H}" clip-path="url(#f3c)"/>`,
});

const feed4 = apple({
  page: 5, eyebrow: "Event & Kalender",
  title: ["Jadwal, kalender,", "dan hasil lomba."],
  sub: ["Kompetisi, latihan, dan workshop", "dalam satu kalender bulanan."],
  link: ["Ikut atau adakan kegiatan? Hubungi Pengurus", "Cabang atau Humas Pengprov ›"],
  visual: calendar(90, 726, 900, 116).replace('filter="url(#sh)"', 'filter="url(#soft)"'),
});

const qrFeed = await qrSvg(220);
const feed5 = apple({
  page: 6, eyebrow: "Kunjungi sekarang",
  title: ["Satu peta,", "seribu sinergi."],
  sub: ["Semua informasi orienteering DKI Jakarta,", "dari ponsel maupun komputer."],
  link: ["fonijakarta.web.id ›"],
  visual: `<g filter="url(#soft)"><rect x="${540 - 200}" y="700" width="400" height="460" rx="40" fill="#fff"/></g>
    <image href="${qrFeed.split("#")[0]}" x="${540 - 150}" y="750" width="300" height="300"/>
    ${fc(1110, 26, F_SUB, "Pindai untuk membuka", 500)}
    ${fc(1250, 24, "#a1a1a6", "Berita · Event · Kalender · Galeri · Galeri Peta · Keanggotaan", 500)}`,
});

// ---------- Story (1080×1920); area aman atas/bawah ±250 px ----------
/** Story bergaya presentasi produk Apple: latar terang polos, teks rata tengah, perangkat besar. */
const SF = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const ct = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") =>
  `<text x="540" y="${y}" font-size="${size}" fill="${fill}" ${SF} font-weight="${weight}" text-anchor="middle" ${extra}>${esc(s)}</text>`;
function story(kind: "instagram" | "whatsapp", qr: string) {
  const W = 1080, H = 1920, BG = "#f5f5f7", TXT = "#1d1d1f", SUB = "#6e6e73", LINK = "#0b57d0";
  const wa = kind === "whatsapp";
  const PW = 520, PH = Math.round(PW * 0.07 + (PW * 0.93) * 1458 / 780);
  const PX = (W - PW) / 2, PY = wa ? 1150 : 1090;
  const soft = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="40" stdDeviation="44" flood-color="#000" flood-opacity="0.14"/></filter>`;
  const r = PW * 0.13, pad = PW * 0.03;
  const device = `<g filter="url(#soft)"><rect x="${PX}" y="${PY}" width="${PW}" height="${PH}" rx="${r}" fill="#1d1d1f"/></g>
    <defs>${clip("scr-" + kind, PX + pad, PY + pad, PW - 2 * pad, PH - 2 * pad, r - pad)}</defs>
    <image href="${klubHead}" x="${PX + pad}" y="${PY + pad}" width="${PW - 2 * pad}" height="${PH - 2 * pad}" preserveAspectRatio="xMidYMin slice" clip-path="url(#scr-${kind})"/>
    <rect x="${W / 2 - PW * 0.15}" y="${PY + pad + 16}" width="${PW * 0.3}" height="${PW * 0.07}" rx="${PW * 0.035}" fill="#1d1d1f"/>`;
  const qrBlock = wa ? `<rect x="${W / 2 - 92}" y="930" width="184" height="184" rx="24" fill="#fff"/><image href="${qr.split("#")[0]}" x="${W / 2 - 74}" y="948" width="148" height="148"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${soft}</defs>
    <rect width="${W}" height="${H}" fill="${BG}"/>
    <image href="${logo}" x="${W / 2 - 95}" y="250" width="190" height="83"/>
    ${ct(470, 34, "#bf4800", "Baru", 600)}
    ${ct(572, 96, TXT, "Website FONI", 700, 'letter-spacing="-2.5"')}
    ${ct(678, 96, TXT, "DKI Jakarta.", 700, 'letter-spacing="-2.5"')}
    ${ct(764, 34, SUB, "Berita, event, peta, dan klub.", 500)}
    ${ct(812, 34, SUB, "Semuanya di satu tempat.", 500)}
    ${ct(890, 32, LINK, wa ? "Pindai atau kunjungi fonijakarta.web.id ›" : "Kunjungi fonijakarta.web.id ›", 500)}
    ${qrBlock}
    ${device}
  </svg>`;
}
const qrStory = await qrSvg(240);

const jobs: [string, string][] = [
  ["story-instagram", story("instagram", qrStory)],
  ["story-whatsapp", story("whatsapp", qrStory)],
  ["feed-1-pembuka", feed0], ["feed-2-website-baru", feed1], ["feed-3-keanggotaan", feed2], ["feed-4-galeri-peta", feed3], ["feed-5-event-kalender", feed4], ["feed-6-kunjungi", feed5],
];
let total = 0;
for (const [name, markup] of jobs) {
  const file = `${OUT}/${name}.png`;
  await sharp(Buffer.from(markup), { density: 144 }).resize(name.startsWith("story") ? 1080 : 1080).png({ compressionLevel: 9, effort: 9, palette: false }).toFile(file);
  const kb = Math.round(statSync(file).size / 1024); total += kb;
  console.log(file.padEnd(40), `${kb} KB`);
}
console.log("total", total, "KB");
void readFileSync;
