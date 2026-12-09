/**
 * Carousel feed Instagram (1080×1350): cara mendapatkan FIDI + alur registrasi ulang
 * Pra Seleksi I – Road to FORNAS IX 2027 (Minggu, 13 Desember 2026, Universitas Budi Luhur).
 * Gaya selaras dengan scripts/promo-praseleksi.mts. Mockup kartu FIDI = desain src/lib/idcard.ts (data contoh).
 * Keluaran: assets/promo/fidi-registrasi/ (gitignored)
 * Jalankan: npx tsx scripts/promo-fidi-registrasi.mts
 */
import sharp from "sharp";
import QRCode from "qrcode";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { topoLines } from "../src/lib/topo";
import { WORDMARK_DOTS, WORDMARK_H, WORDMARK_PATHS } from "../src/lib/fidiWordmark";
import { logoRow } from "./praseleksi-logos.mjs";

const OUT = "assets/promo/fidi-registrasi";
mkdirSync(OUT, { recursive: true });

const W = 1080, H = 1350, TOTAL = 9;
const BG = "#f5f5f7", TXT = "#1d1d1f", SUB = "#6e6e73", LINK = "#0b57d0", EYE = "#bf4800";
const NAVY = "#080859", ORANGE = "#faae47", LINE = "#e5e5ea", GREEN = "#047857";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const c = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") => t(540, y, size, fill, s, weight, `text-anchor="middle" ${extra}`);
const b64 = (buf: Buffer, mime = "image/png") => `data:${mime};base64,${buf.toString("base64")}`;
const logo = b64(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(920).png().toBuffer());
const LOGO_AR = 1840 / 800;

const soft = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="30" stdDeviation="36" flood-color="#000" flood-opacity="0.11"/></filter>
  <filter id="lift" x="-40%" y="-30%" width="180%" height="160%"><feDropShadow dx="0" dy="24" stdDeviation="26" flood-color="#080859" flood-opacity="0.22"/></filter>`;
const card = (x: number, y: number, w: number, h: number, r = 36, fill = "#fff") =>
  `<g filter="url(#soft)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/></g>`;
const contours = (peaks: { x: number; y: number; r: number; rings: number; seed: number }[], op = 0.07) =>
  `<g fill="none" stroke="${NAVY}" stroke-opacity="${op}" stroke-linejoin="round">${topoLines(W, H, peaks).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;
const flag = (x: number, y: number, s = 30) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.14}" fill="#fff" stroke="${NAVY}" stroke-opacity="0.2"/><path d="M${x + s} ${y + s * 0.12} V${y + s * 0.86} a${s * 0.14} ${s * 0.14} 0 0 1 -${s * 0.14} ${s * 0.14} H${x} Z" fill="${ORANGE}"/>`;

/** Catatan cakupan berlaku FiDi (kotak lebar 860, tinggi 96, mulai y). */
const scopeNote = (y: number) => {
  const tw = 412; // perkiraan lebar judul (23px bold) agar ikon + judul rata tengah sebagai satu grup
  const ix = 540 - (tw + 34) / 2;
  return `<rect x="110" y="${y}" width="860" height="96" rx="24" fill="#eef0fb"/>
   <g transform="translate(${ix} ${y + 17}) scale(0.7)" fill="none" stroke="${NAVY}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 37 C20 37 8 25 8 16 a12 12 0 0 1 24 0 C32 25 20 37 20 37 Z"/><circle cx="20" cy="16" r="4.5"/></g>
   ${t(ix + 34, y + 42, 23, NAVY, "Hanya berlaku di wilayah DKI Jakarta", 700)}
   ${c(y + 74, 20, SUB, "Kegiatan resmi / rekomendasi FONI DKI Jakarta, bagi klub terdaftar.", 500)}`;
};

// Ikon garis 40×40
const ICON = {
  cal: `<rect x="4" y="8" width="32" height="28" rx="6"/><path d="M4 16 H36 M12 4 V11 M28 4 V11"/>`,
  clock: `<circle cx="20" cy="20" r="16"/><path d="M20 11 V20 L26 24"/>`,
  pin: `<path d="M20 37 C20 37 8 25 8 16 a12 12 0 0 1 24 0 C32 25 20 37 20 37 Z"/><circle cx="20" cy="16" r="4.5"/>`,
  qr: `<rect x="5" y="5" width="12" height="12" rx="2"/><rect x="23" y="5" width="12" height="12" rx="2"/><rect x="5" y="23" width="12" height="12" rx="2"/><path d="M23 23 H28 V28 M35 23 V35 H28 M23 31 V35"/>`,
  id: `<rect x="4" y="9" width="32" height="24" rx="4"/><circle cx="14" cy="19" r="4"/><path d="M8 28 c1-4 11-4 12 0 M24 17 H31 M24 23 H31"/>`,
  user: `<circle cx="20" cy="13" r="7"/><path d="M6 36 c2-9 26-9 28 0"/>`,
  phone: `<rect x="11" y="3" width="18" height="34" rx="4"/><path d="M18 32 H22"/>`,
  print: `<path d="M11 15 V5 H29 V15 M11 29 H6 V15 H34 V29 H29 M11 23 H29 V36 H11 Z"/>`,
  ticket: `<path d="M4 12 H36 V17 a3 3 0 0 0 0 6 V28 H4 V23 a3 3 0 0 0 0 -6 Z M24 12 V28" />`,
  help: `<circle cx="20" cy="20" r="16"/><path d="M15 15 a5 5 0 1 1 7 4.6 c-1.5.7-2 1.6-2 3.4 M20 28 V28.5"/>`,
};
const icon = (k: keyof typeof ICON, x: number, y: number, col = NAVY, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</g>`;

const EVENT = { hari: "Minggu", tgl: "13", bln: "Desember 2026", jam: "06.00 WIB", tempat: "Universitas Budi Luhur", alamat: "Jl. Ciledug Raya, Pesanggrahan, Jakarta Selatan 12260" };

// ---------- Mockup kartu FIDI (vektor; satuan pt kartu, y ke bawah) ----------
const CW = 153.07, CH = 242.65, M = 11, BAND = 46;
const qrSvg = await QRCode.toString("https://www.fonijakarta.web.id/verifikasi", { type: "svg", errorCorrectionLevel: "M", margin: 0, color: { dark: "#0b0b3b", light: "#ffffff" } });
const qrUri = b64(Buffer.from(qrSvg), "image/svg+xml");
const bandTopo = topoLines(CW, BAND, [{ x: CW * 0.12, y: BAND * 1.25, r: 70, rings: 6, seed: 3 }, { x: CW * 1.02, y: BAND * -0.3, r: 60, rings: 5, seed: 9 }], { levels: 6, indexEvery: 3 });
let cardId = 0;
/** Kartu FIDI contoh selebar `w` px dengan pojok kiri-atas (x, y); `rot` derajat. */
function fidiCard(x: number, y: number, w: number, rot = 0, o: { name?: string; shadow?: boolean } = {}) {
  const k = w / CW, id = `fc${cardId++}`;
  const sp = (s: string, size: number, tr: number) => `letter-spacing="${size * tr}"`;
  const wmH = 10.5, wmTop = 12, ws = wmH / WORDMARK_H;
  const lw = 29, lh = lw / LOGO_AR, lcy = wmTop + wmH / 2;
  const tileX = (CW - 84) / 2, tileY = 43.5, g = 3.2, arm = 9;
  const bracket = (bx: number, by: number, dx: number, dy: number, col: string) => `<path d="M${bx + dx * arm} ${by} H${bx} V${by + dy * arm}" fill="none" stroke="${col}" stroke-width="1.2" stroke-linecap="round"/>`;
  const pcx = CW - M - 14, pcy = CH - 23;
  const body = `
    <defs>
      <clipPath id="${id}c"><rect width="${CW}" height="${CH}" rx="8"/></clipPath>
      <linearGradient id="${id}n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#11117d"/><stop offset="0.55" stop-color="#080859"/><stop offset="1" stop-color="#04043a"/></linearGradient>
      <radialGradient id="${id}g" cx="0.95" cy="0.1" r="0.8"><stop offset="0" stop-color="#3a3ab8" stop-opacity="0.45"/><stop offset="1" stop-color="#3a3ab8" stop-opacity="0"/></radialGradient>
    </defs>
    <g clip-path="url(#${id}c)">
      <rect width="${CW}" height="${CH}" fill="#fff"/>
      <rect width="${CW}" height="3" fill="${NAVY}"/><rect x="${CW - M - 20}" width="20" height="3" fill="${ORANGE}"/>
      <g transform="translate(${M} ${wmTop}) scale(${ws})">${WORDMARK_PATHS.map((d) => `<path d="${d}" fill="${NAVY}"/>`).join("")}${WORDMARK_DOTS.map((d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${ORANGE}"/>`).join("")}</g>
      <text x="${M + 0.5}" y="29" font-size="3.3" fill="#9ca3af" ${FONT} ${sp("", 3.3, 0.22)}>FONI DKI IDENTITY</text>
      <image href="${logo}" x="${CW - M - lw}" y="${lcy - lh / 2}" width="${lw}" height="${lh}"/>
      <rect x="${(CW - 100) / 2}" y="35.5" width="100" height="104" rx="7" fill="#f3f4f9"/>
      <rect x="${tileX}" y="${tileY}" width="84" height="84" rx="3.5" fill="#fff" stroke="#e0e5ef" stroke-width="0.4"/>
      <image href="${qrUri}" x="${tileX + 6}" y="${tileY + 6}" width="72" height="72"/>
      ${bracket(tileX - g, tileY - g, 1, 1, NAVY)}${bracket(tileX + 84 + g, tileY - g, -1, 1, NAVY)}${bracket(tileX - g, tileY + 84 + g, 1, -1, NAVY)}${bracket(tileX + 84 + g, tileY + 84 + g, -1, -1, ORANGE)}
      <text x="${CW / 2}" y="134.9" font-size="3.3" font-weight="700" fill="#737a94" text-anchor="middle" ${FONT} ${sp("", 3.3, 0.2)}>PINDAI UNTUK VERIFIKASI</text>
      <text x="${CW / 2}" y="152" font-size="10" font-weight="700" fill="${NAVY}" text-anchor="middle" ${FONT}>${esc(o.name ?? "Nama Atlet")}</text>
      <rect x="${CW / 2 - 42}" y="158" width="84" height="8.6" rx="4.3" fill="#eceef6"/>
      <text x="${CW / 2}" y="164" font-size="4" font-weight="700" fill="${NAVY}" text-anchor="middle" ${FONT} ${sp("", 4, 0.14)}>ATLET · KELAS M21 · PUTRA</text>
      <text x="${CW / 2}" y="177" font-size="6.2" font-weight="700" fill="#111827" text-anchor="middle" ${FONT}>Nama Klub</text>
      <text x="${CW / 2}" y="184.5" font-size="5" fill="#6b7280" text-anchor="middle" ${FONT}>Jakarta Timur</text>
      <g transform="translate(0 ${CH - BAND})">
        <rect width="${CW}" height="${BAND}" fill="url(#${id}n)"/><rect width="${CW}" height="${BAND}" fill="url(#${id}g)"/>
        ${bandTopo.map((l) => `<path d="${l.d}" fill="none" stroke="#fff" stroke-opacity="${l.index ? 0.16 : 0.09}" stroke-width="${l.index ? 0.45 : 0.3}"/>`).join("")}
        <rect x="${M}" width="24" height="1.4" fill="${ORANGE}"/>
      </g>
      <rect x="${M}" y="${CH - 27.5 - 5.2}" width="5.2" height="5.2" fill="#fff"/><path d="M${M} ${CH - 27.5} L${M + 5.2} ${CH - 32.7} V${CH - 27.5} Z" fill="${ORANGE}"/>
      <text x="${M + 8.2}" y="${CH - 28.6}" font-size="3.4" fill="#b8bddb" ${FONT} ${sp("", 3.4, 0.22)}>NO. ANGGOTA</text>
      <text x="${M}" y="${CH - 16}" font-size="8.6" font-weight="700" fill="#fff" ${FONT}>FIDI-A-T-00000</text>
      <text x="${M}" y="${CH - 8.6}" font-size="3.6" fill="#a8adcf" ${FONT}>Anggota Atlet FONI DKI Jakarta</text>
      <circle cx="${pcx}" cy="${pcy}" r="17.4" fill="none" stroke="${ORANGE}" stroke-width="0.6"/>
      <circle cx="${pcx}" cy="${pcy}" r="16" fill="#fff"/><circle cx="${pcx}" cy="${pcy}" r="14" fill="#eceef3"/>
      <circle cx="${pcx}" cy="${pcy - 3.1}" r="4.2" fill="#cdd1dc"/><ellipse cx="${pcx}" cy="${pcy + 7}" rx="7.6" ry="4.5" fill="#cdd1dc"/>
    </g>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot} ${w / 2} ${(CH * k) / 2})"${o.shadow === false ? "" : ' filter="url(#lift)"'}><g transform="scale(${k})">${body}</g></g>`;
}
const cardH = (w: number) => (w / CW) * CH;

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
const step = (y: number, n: number, title: string, sub: string) =>
  `<circle cx="190" cy="${y + 10}" r="36" fill="${NAVY}"/>${t(190, y + 23, 36, "#fff", String(n), 800, 'text-anchor="middle"')}
   ${t(256, y + 4, 31, TXT, title, 700)}${t(256, y + 44, 24, SUB, sub, 500)}`;
const stepSm = (y: number, n: number, title: string, sub: string) =>
  `<circle cx="186" cy="${y + 8}" r="28" fill="${NAVY}"/>${t(186, y + 18, 28, "#fff", String(n), 800, 'text-anchor="middle"')}
   ${t(240, y + 2, 26, TXT, title, 700)}${t(240, y + 36, 21, SUB, sub, 500)}`;
const checkItem = (y: number, k: keyof typeof ICON, title: string, sub: string, col = NAVY, bg = "#eef0fb") =>
  `<circle cx="190" cy="${y}" r="38" fill="${bg}"/>${icon(k, 170, y - 20, col)}
   ${t(256, y - 4, 31, TXT, title, 700)}${t(256, y + 36, 24, SUB, sub, 500)}`;
const hr = (y: number) => `<rect x="150" y="${y}" width="780" height="2" fill="${LINE}"/>`;

// ---------- 1. Cover ----------
const coverW = 280;
const s1 = slide({
  page: 1, eyebrow: "Kartu anggota resmi FONI DKI Jakarta",
  title: ["Kenalan", "dengan FiDi."],
  sub: ["FONI DKI Identity untuk atlet & tenaga ahli."],
  bg: contours([{ x: 540, y: 900, r: 520, rings: 10, seed: 4 }], 0.06),
  body: `${fidiCard(540 - coverW / 2, 540, coverW, -4)}
    ${c(1046, 28, TXT, "Satu kartu, satu QR, identitas resmi anggota.", 700)}
    ${c(1084, 24, SUB, "Simak cara mendapatkannya di slide berikut.", 500)}
    ${scopeNote(1120)}`,
});

// ---------- 2. Apa itu FiDi ----------
const feat = (y: number, k: keyof typeof ICON, title: string, l1: string, l2: string) =>
  `<circle cx="508" cy="${y}" r="32" fill="#eef0fb"/>${icon(k, 491, y - 17, NAVY, 0.85)}
   ${t(560, y - 6, 29, TXT, title, 700)}${t(560, y + 28, 22, SUB, l1, 500)}${t(560, y + 56, 22, SUB, l2, 500)}`;
const s2 = slide({
  page: 2, eyebrow: "Kenalan dulu",
  title: ["Apa itu", "FiDi?"],
  sub: ["FONI DKI Identity: kartu anggota resmi", "atlet & tenaga ahli FONI DKI Jakarta."],
  body: `${card(110, 590, 860, 620)}
    ${fidiCard(150, 678, 280, 0, { shadow: false })}
    ${feat(714, "qr", "QR besar di tengah", "Dipindai petugas saat registrasi", "ulang & untuk cek keaslian.")}
    ${feat(884, "id", "Nomor anggota unik", "Diberikan otomatis, berlaku", "tetap selama jadi anggota.")}
    ${feat(1054, "user", "Identitas atlet", "Nama, kategori & kelas, klub,", "wilayah, dan foto.")}`,
});

// ---------- 2b. Membaca nomor FiDi ----------
const SEG = [
  { s: "FIDI", w: 176, fill: NAVY, col: "#fff", label: "Kode kartu" },
  { s: "A", w: 92, fill: ORANGE, col: NAVY, label: "Jenis" },
  { s: "T", w: 92, fill: "#eef0fb", col: NAVY, label: "Wilayah" },
  { s: "00012", w: 220, fill: "#fff", col: NAVY, label: "No. Registrasi" },
];
const segRow = () => {
  const gap = 44, total = SEG.reduce((a, g) => a + g.w, 0) + gap * (SEG.length - 1);
  let x = 540 - total / 2;
  return SEG.map((g, i) => {
    const cx = x + g.w / 2;
    const out = `<rect x="${x}" y="640" width="${g.w}" height="96" rx="18" fill="${g.fill}" ${g.fill === "#fff" ? `stroke="${NAVY}" stroke-width="3"` : ""}/>
      ${t(cx, 706, 52, g.col, g.s, 800, 'text-anchor="middle" letter-spacing="1"')}
      ${t(cx, 772, 21, SUB, g.label, 600, 'text-anchor="middle"')}
      ${i < SEG.length - 1 ? t(x + g.w + gap / 2, 704, 44, "#c7c9d6", "–", 700, 'text-anchor="middle"') : ""}`;
    x += g.w + gap;
    return out;
  }).join("");
};
const cap = (y: number, s: string) => t(150, y, 19, "#8e8e93", s, 700, 'letter-spacing="3"');
const chip = (x: number, y: number, w: number, code: string, name: string, hi = false) =>
  `<rect x="${x}" y="${y}" width="${w}" height="56" rx="16" fill="${hi ? "#fff4e0" : "#f4f5f9"}"/>
   <rect x="${x + 10}" y="${y + 10}" width="36" height="36" rx="10" fill="${hi ? ORANGE : NAVY}"/>
   ${t(x + 28, y + 36, 22, hi ? NAVY : "#fff", code, 800, 'text-anchor="middle"')}
   ${t(x + 60, y + 36, 23, TXT, name, 600)}`;
const s2b = slide({
  page: 3, eyebrow: "Kenali nomormu",
  title: ["Membaca", "nomor FiDi."],
  sub: ["Setiap bagian punya arti, dan nomor", "tidak berubah selama jadi anggota."],
  body: `${card(110, 590, 860, 620)}
    ${segRow()}
    ${hr(800)}
    ${cap(846, "JENIS")}
    ${chip(150, 862, 250, "A", "Atlet", true)}
    ${cap(958, "WILAYAH")}
    ${chip(150, 976, 250, "P", "Jakarta Pusat")}${chip(415, 976, 250, "U", "Jakarta Utara")}${chip(680, 976, 250, "B", "Jakarta Barat")}
    ${chip(150, 1042, 250, "S", "Jakarta Selatan")}${chip(415, 1042, 250, "T", "Jakarta Timur", true)}${chip(680, 1042, 250, "K", "Kep. Seribu")}
    ${cap(1134, "NO. REGISTRASI")}
    ${t(150, 1170, 23, SUB, "5 digit, berurutan per jenis & wilayah. Contoh: atlet ke-12 Jakarta Timur.", 500)}`,
});

// ---------- 3. Cara mendapatkan ----------
const s3 = slide({
  page: 4, eyebrow: "Cara mendapatkan FiDi",
  title: ["Empat langkah,", "lewat klubmu."],
  sub: ["FiDi diterbitkan untuk atlet dari klub", "yang terdaftar di FONI DKI Jakarta."],
  body: `${card(110, 590, 860, 620)}
    <path d="M190 711 V1089" stroke="${LINE}" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
    ${step(665, 1, "Klub terdaftar di FONI DKI", "Belum? Daftarkan lewat Pengcab di wilayahmu.")}
    ${step(815, 2, "Klub mendata atletnya", "Nama, tanggal lahir, kelas, dan foto wajah.")}
    ${step(965, 3, "Data diverifikasi pengurus", "Nomor anggota FiDi terbit otomatis.")}
    ${step(1115, 4, "Minta kartu FiDi ke klub", "Pengurus klub mengunduh & membagikannya.")}`,
});

// ---------- 4. Simpan di HP atau cetak ----------
const phone = (cx: number, y: number) => `<rect x="${cx - 78}" y="${y}" width="156" height="300" rx="26" fill="${NAVY}"/>
  <rect x="${cx - 70}" y="${y + 10}" width="140" height="280" rx="19" fill="#eef0fb"/><rect x="${cx - 22}" y="${y + 16}" width="44" height="8" rx="4" fill="${NAVY}"/>
  ${fidiCard(cx - 58, y + 54, 116, 0, { shadow: false })}`;
const printed = (cx: number, y: number) => {
  const w = 150, h = cardH(w), x = cx - w / 2, m = 12;
  const tick = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a1a1a6" stroke-width="2"/>`;
  return `${fidiCard(x, y + 30, w, 0)}
    ${tick(x - m - 14, y + 30, x - m, y + 30)}${tick(x, y + 30 - m - 14, x, y + 30 - m)}${tick(x + w + m, y + 30 + h, x + w + m + 14, y + 30 + h)}${tick(x + w, y + 30 + h + m, x + w, y + 30 + h + m + 14)}`;
};
const s4 = slide({
  page: 5, eyebrow: "Sudah dapat FiDi?",
  title: ["Simpan di HP", "atau cetak."],
  sub: ["Dua-duanya bisa dipindai petugas", "saat registrasi ulang."],
  body: `${card(110, 590, 410, 470, 32)}${card(560, 590, 410, 470, 32)}
    ${phone(315, 622)}
    ${t(315, 972, 30, TXT, "Digital", 700, 'text-anchor="middle"')}${t(315, 1010, 22, SUB, "Simpan PDF / screenshot", 500, 'text-anchor="middle"')}${t(315, 1038, 22, SUB, "di galeri HP.", 500, 'text-anchor="middle"')}
    ${printed(765, 622)}
    ${t(765, 972, 30, TXT, "Cetak", 700, 'text-anchor="middle"')}${t(765, 1010, 22, SUB, "Ukuran kartu 54 × 85,6 mm,", 500, 'text-anchor="middle"')}${t(765, 1038, 22, SUB, "skala cetak 100%.", 500, 'text-anchor="middle"')}
    ${card(110, 1090, 860, 120, 32)}
    ${flag(150, 1112, 34)}${t(204, 1138, 26, NAVY, "Pastikan QR utuh & tajam.", 700)}
    ${t(204, 1176, 22, SUB, "Tidak terpotong, tidak buram, layar tidak retak.", 500)}`,
});

// ---------- 5. Waktu & tempat registrasi ulang ----------
const row = (y: number, k: keyof typeof ICON, label: string, main: string, note?: string) =>
  `${icon(k, 150, y - 2)}${t(212, y + 12, 20, "#a1a1a6", label.toUpperCase(), 700, 'letter-spacing="2.5"')}
   ${t(212, y + 54, 33, TXT, main, 700)}${note ? t(212, y + 92, 24, SUB, note, 500) : ""}`;
const s5 = slide({
  page: 6, eyebrow: "Hari H",
  title: ["Registrasi ulang,", "13 Desember."],
  sub: ["Datang lebih awal agar antrean lancar", "sebelum kegiatan dimulai."],
  body: `${card(110, 590, 860, 620)}
    ${row(630, "cal", "Hari & tanggal", `${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln}`)}
    ${hr(736)}
    ${row(770, "clock", "Kegiatan dimulai", EVENT.jam, "Registrasi ulang sebelum kegiatan dimulai.")}
    ${hr(906)}
    ${row(940, "pin", "Lokasi", EVENT.tempat, EVENT.alamat)}
    ${hr(1076)}
    ${row(1100, "qr", "Bawa", "FiDi (HP / kartu) atau tiket QR")}`,
});

// ---------- 6. Alur registrasi ulang ----------
const scanVisual = () => {
  const w = 150, h = cardH(w), x = 250, y = 630;
  const pcx = 750, py = 622;
  return `${fidiCard(x, y, w, -3)}
    <g fill="none" stroke="${ORANGE}" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 16"><path d="M${x + w + 40} ${y + h / 2} H${pcx - 110}"/></g>
    <path d="M${pcx - 122} ${y + h / 2 - 14} L${pcx - 100} ${y + h / 2} L${pcx - 122} ${y + h / 2 + 14}" fill="none" stroke="${ORANGE}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="${pcx - 80}" y="${py}" width="160" height="250" rx="26" fill="${NAVY}"/>
    <rect x="${pcx - 72}" y="${py + 10}" width="144" height="230" rx="19" fill="#0e0e2e"/>
    <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round">
      <path d="M${pcx - 44} ${py + 70} V${py + 52} H${pcx - 26}"/><path d="M${pcx + 26} ${py + 52} H${pcx + 44} V${py + 70}"/>
      <path d="M${pcx - 44} ${py + 130} V${py + 148} H${pcx - 26}"/><path d="M${pcx + 26} ${py + 148} H${pcx + 44} V${py + 130}"/></g>
    <rect x="${pcx - 60}" y="${py + 176}" width="120" height="40" rx="20" fill="${GREEN}"/>
    <path d="M${pcx - 42} ${py + 196} l7 7 l13 -14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    ${t(pcx + 12, py + 204, 20, "#fff", "Hadir", 700, 'text-anchor="middle"')}
    <circle cx="${pcx}" cy="${py + 100}" r="5" fill="${ORANGE}"/>`;
};
const s6 = slide({
  page: 6, eyebrow: "Alur registrasi ulang",
  title: ["Pindai,", "langsung hadir."],
  sub: ["Cukup tunjukkan QR, petugas yang memindai.", "Tidak perlu isi formulir lagi."],
  body: `${card(110, 590, 860, 620)}
    ${scanVisual()}
    ${hr(896)}
    ${stepSm(952, 1, "Datang ke meja registrasi ulang", "Di Universitas Budi Luhur, sebelum kegiatan dimulai.")}
    ${stepSm(1042, 2, "Tunjukkan QR FiDi kamu", "Dari layar HP atau kartu cetak.")}
    ${stepSm(1132, 3, "Tercatat hadir", "Petugas memindai, namamu masuk daftar hadir.")}`,
});

// ---------- 7. Belum punya FiDi / tertinggal ----------
const s7 = slide({
  page: 7, eyebrow: "HP / kartu tertinggal?",
  title: ["Tenang, tetap", "bisa hadir."],
  sub: ["Petugas tetap bisa mencarimu", "di daftar peserta."],
  body: `${card(110, 590, 860, 620)}
    <circle cx="540" cy="808" r="92" fill="#eef0fb"/>${icon("user", 540 - 48, 808 - 48, NAVY, 2.4)}
    ${c(973, 44, TXT, "Sebutkan ke petugas", 700)}
    ${c(1033, 32, SUB, "Nama lengkap, nomor FiDi,", 500)}
    ${c(1076, 32, SUB, "atau nama klubmu.", 500)}`,
});

// ---------- 8. Kontak & penutup ----------
const CP: [string, string, string][] = [
  ["Jakarta Barat", "Alif", "0851 6126 5742"],
  ["Jakarta Selatan", "Ranu", "0895 1740 7358"],
  ["Jakarta Timur", "Feri", "0812 8365 1917"],
  ["Jakarta Pusat", "Yohanes", "0878 8949 1658"],
];
const cpCard = (x: number, y: number, [wil, nama, hp]: [string, string, string]) =>
  `${card(x, y, 410, 295, 32)}
   ${flag(x + 34, y + 40, 32)}${t(x + 82, y + 66, 20, "#a1a1a6", "PENGCAB FONI", 700, 'letter-spacing="2.5"')}
   ${t(x + 34, y + 140, 36, TXT, wil, 700, 'letter-spacing="-0.5"')}
   ${t(x + 34, y + 198, 30, LINK, hp, 700)}
   ${t(x + 34, y + 244, 25, SUB, `a.n. ${nama}`, 500)}`;
const s8 = slide({
  page: 8, eyebrow: "Butuh bantuan?",
  title: ["Tanya FiDi?", "Hubungi Pengcab."],
  sub: ["Untuk status FiDi dan data atlet,", "hubungi Pengcab di wilayah klubmu."],
  body: `${CP.map((cp, i) => cpCard(110 + (i % 2) * 450, 590 + Math.floor(i / 2) * 325, cp)).join("")}`,
});

// ---------- 10. Dipakai untuk Pra Seleksi I ----------
const s10 = slide({
  page: 9, logos: true, eyebrow: "Kegiatan Pra Seleksi I",
  title: ["FiDi untuk", "registrasi ulang."],
  sub: ["Kartu FiDi digunakan untuk registrasi ulang", "Kegiatan Pra Seleksi I."],
  bg: contours([{ x: 540, y: 1000, r: 520, rings: 10, seed: 7 }], 0.05),
  body: `${card(110, 590, 860, 620)}
    <rect x="250" y="636" width="580" height="50" rx="25" fill="#fff4e0"/>
    ${c(670, 20, "#b45309", "PRA SELEKSI I · ROAD TO FORNAS IX 2027", 800, 'letter-spacing="2"')}
    ${row(742, "cal", "Hari & tanggal", `${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln}`, `Kegiatan dimulai ${EVENT.jam}`)}
    ${hr(878)}
    ${row(912, "pin", "Lokasi", EVENT.tempat, EVENT.alamat)}
    ${hr(1048)}
    ${c(1108, 30, TXT, "Bawa FiDi-mu, sampai jumpa di garis start!", 700)}
    ${c(1150, 24, SUB, "Alur lengkapnya ada di slide 6–7.", 500)}`,
});

const jobs: [string, string][] = [
  ["feed-1-cover", s1], ["feed-2-apa-itu-fidi", s2], ["feed-3-nomor-fidi", s2b], ["feed-4-cara-mendapatkan", s3], ["feed-5-simpan-cetak", s4],
  ["feed-6-alur-registrasi", s6], ["feed-7-hp-tertinggal", s7], ["feed-8-kontak", s8], ["feed-9-pra-seleksi", s10],
];
for (const [name, markup] of jobs) {
  const file = `${OUT}/${name}.png`;
  await sharp(Buffer.from(markup), { density: 144 }).resize(W).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toFile(file);
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}

writeFileSync(`${OUT}/caption.md`, `Kenalan dengan FiDi 🧭

FiDi (FONI DKI Identity) adalah kartu anggota resmi atlet & tenaga ahli FONI DKI Jakarta. Satu kartu, satu QR, identitas resmi anggota.

📍 Hanya berlaku di wilayah DKI Jakarta, untuk kegiatan resmi atau yang direkomendasikan FONI DKI Jakarta, bagi atlet dari klub terdaftar.

📌 Cara mendapatkan FiDi
1. Klub terdaftar di FONI DKI Jakarta (belum? daftar lewat Pengcab wilayahmu)
2. Klub mendata atletnya: nama, tanggal lahir, kelas, dan foto
3. Data diverifikasi pengurus, nomor anggota FiDi terbit otomatis
4. Minta kartu FiDi ke pengurus klub

🔢 Membaca nomor FiDi, contoh FIDI-A-T-00012
• FIDI = kode kartu
• A = jenis anggota (A Atlet)
• T = wilayah (P Pusat, U Utara, B Barat, S Selatan, T Timur, K Kepulauan Seribu)
• 00012 = nomor registrasi, berurutan per jenis & wilayah
Nomor diberikan otomatis dan tidak berubah selama jadi anggota.

📱 Simpan di HP atau cetak ukuran kartu (54 × 85,6 mm). Pastikan QR utuh dan tajam.

✅ FiDi digunakan untuk registrasi ulang Kegiatan Pra Seleksi I
🗓 ${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln}
⏰ Kegiatan dimulai ${EVENT.jam}, datang lebih awal
📍 ${EVENT.tempat}, Jl. Ciledug Raya, RT.10/RW.2, Petukangan Utara, Kec. Pesanggrahan, Kota Jakarta Selatan, DKI Jakarta 12260

Tunjukkan QR FiDi, petugas memindai, kamu langsung tercatat hadir.
HP / kartu tertinggal? Sebutkan nama, nomor FiDi, atau klub ke petugas registrasi ulang.

Pertanyaan seputar FiDi dan data atlet: hubungi Pengcab di wilayah klubmu (kontak di slide terakhir).

Sampai jumpa di garis start! 🏁

#FONIDKIJakarta #Orienteering #FiDi #PraSeleksi #RoadToFORNAS2027 #FORNASIX #OrienteeringIndonesia
`);
console.log(`${OUT}/caption.md`);

// ---------- Story IG (1080×1920): ringkasan carousel ----------
// Zona aman: elemen penting di antara y≈220 dan y≈1700 (atas: bilah profil, bawah: kolom balasan).
{
  const SH = 1920, cw = 280;
  const bg = `<g fill="none" stroke="${NAVY}" stroke-opacity="0.05" stroke-linejoin="round">${topoLines(W, SH, [{ x: 540, y: 980, r: 620, rings: 11, seed: 9 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;
  const story = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SH}" viewBox="0 0 ${W} ${SH}"><defs>${soft}</defs>
    <rect width="${W}" height="${SH}" fill="${BG}"/>${bg}
    ${logoRow(W / 2, 220, 62, 52)}
    ${c(400, 32, EYE, "Kegiatan Pra Seleksi I", 600)}
    ${c(492, 84, TXT, "Registrasi ulang", 700, 'letter-spacing="-2"')}
    ${c(588, 84, TXT, "pakai FiDi.", 700, 'letter-spacing="-2"')}
    ${c(656, 30, SUB, "Tunjukkan QR kartu FiDi, langsung tercatat hadir.", 500)}
    ${fidiCard(540 - cw / 2, 712, cw, -3)}
    ${card(110, 1210, 860, 430)}
    ${row(1248, "cal", "Hari & tanggal", `${EVENT.hari}, ${EVENT.tgl} ${EVENT.bln}`, `Kegiatan dimulai ${EVENT.jam}`)}
    ${hr(1364)}
    ${row(1392, "pin", "Lokasi", EVENT.tempat, "Jl. Ciledug Raya, Pesanggrahan, Jakarta Selatan")}
    ${hr(1508)}
    ${flag(150, 1542, 34)}${t(204, 1568, 26, NAVY, "Belum punya FiDi? Minta ke pengurus klubmu.", 700)}
    ${t(204, 1606, 22, SUB, "HP / kartu tertinggal? Sebutkan nama atau nomor FiDi.", 500)}
    ${c(1696, 24, "#8e8e93", "Panduan lengkap ada di postingan terbaru kami", 600)}
  </svg>`;
  const file = `${OUT}/story-fidi-registrasi.png`;
  await sharp(Buffer.from(story), { density: 144 }).resize(W).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toFile(file);
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}

// ---------- Story IG: sampul "pengalaman baru" ----------
{
  const SH = 1920, cw = 310;
  const bg = `<g fill="none" stroke="${NAVY}" stroke-opacity="0.06" stroke-linejoin="round">${topoLines(W, SH, [{ x: 540, y: 1080, r: 640, rings: 11, seed: 4 }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;
  const story = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SH}" viewBox="0 0 ${W} ${SH}"><defs>${soft}</defs>
    <rect width="${W}" height="${SH}" fill="${BG}"/>${bg}
    <image href="${logo}" x="${W / 2 - 100}" y="220" width="200" height="${200 / LOGO_AR}"/>
    <rect x="${540 - 70}" y="388" width="140" height="48" rx="24" fill="${ORANGE}"/>${c(421, 22, NAVY, "BARU", 800, 'letter-spacing="4"')}
    ${c(500, 32, EYE, "Pengalaman baru jadi anggota", 600)}
    ${c(596, 88, TXT, "Kenalan", 700, 'letter-spacing="-2"')}
    ${c(696, 88, TXT, "dengan FiDi.", 700, 'letter-spacing="-2"')}
    ${c(768, 30, SUB, "FONI DKI Identity, kartu anggota resmi", 500)}
    ${c(810, 30, SUB, "FONI DKI Jakarta.", 500)}
    ${fidiCard(540 - cw / 2, 872, cw, -4)}
    ${c(1450, 32, TXT, "Satu kartu, satu QR, identitas resmi anggota.", 700)}
    ${c(1496, 27, SUB, "Registrasi ulang kini cukup sekali pindai.", 500)}
    ${scopeNote(1540)}
    ${c(1700, 24, "#8e8e93", "Simak panduannya di postingan terbaru kami", 600)}
  </svg>`;
  const file = `${OUT}/story-fidi-pengalaman-baru.png`;
  await sharp(Buffer.from(story), { density: 144 }).resize(W).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toFile(file);
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}

// ---------- Poster B5: informasi FiDi (PDF vektor, ukuran kecil) ----------
// Lembar informasi bergaya dokumen organisasi: rata kiri, garis pemisah tipis, tanpa info event.
// Kanvas 1240×1761 (rasio B5 ISO) → PDF 176×250 mm lewat cairosvg, lalu gambar tersemat dikompres Ghostscript.
{
  const PW = 1240, PH = 1761, L = 84, RX = PW - 84, PAPER = "#f7f6f2", INK = "#1f2033", MUTED = "#5f6170", RULE = "#d9d7cf";
  const tx = (x: number, y: number, size: number, fill: string, s: string, weight = 400, extra = "") => t(x, y, size, fill, s, weight, extra);
  const lines = (x: number, y: number, size: number, lh: number, fill: string, ls: string[], weight = 400) => ls.map((s, i) => tx(x, y + i * lh, size, fill, s, weight)).join("");
  const rule = (y: number, x1 = L, x2 = RX, col = RULE, w = 1.5) => `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${w}" fill="${col}"/>`;
  const label = (x: number, y: number, s: string) => tx(x, y, 15, MUTED, s.toUpperCase(), 700, 'letter-spacing="1.6"');
  const wordmark = (x: number, y: number, h: number) => {
    const s = h / WORDMARK_H;
    return `<g transform="translate(${x} ${y}) scale(${s})">${WORDMARK_PATHS.map((d) => `<path d="${d}" fill="${NAVY}"/>`).join("")}${WORDMARK_DOTS.map((d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${ORANGE}"/>`).join("")}</g>`;
  };

  // Panel kanan: kartu contoh di atas bidang navy bertopografi
  const panX = 760, panY = 196, panW = RX - 760, panH = 556, fw = 268, fh = cardH(fw);
  const panTopo = topoLines(panW, panH, [{ x: panW * 0.55, y: panH * 0.45, r: 330, rings: 9, seed: 12 }])
    .map((l) => `<path d="${l.d}" stroke-width="${l.index ? 1.8 : 1}"/>`).join("");
  const panel = `<clipPath id="pan"><rect x="${panX}" y="${panY}" width="${panW}" height="${panH}" rx="18"/></clipPath>
    <rect x="${panX}" y="${panY}" width="${panW}" height="${panH}" rx="18" fill="${NAVY}"/>
    <g clip-path="url(#pan)"><g transform="translate(${panX} ${panY})" fill="none" stroke="#fff" stroke-opacity="0.09">${panTopo}</g></g>
    <rect x="${panX + panW / 2 - fw / 2 + 10}" y="${panY + (panH - fh) / 2 + 14}" width="${fw}" height="${fh}" rx="14" fill="#000" fill-opacity="0.25" transform="rotate(3 ${panX + panW / 2} ${panY + panH / 2})"/>
    ${fidiCard(panX + panW / 2 - fw / 2, panY + (panH - fh) / 2, fw, 3, { shadow: false })}`;

  // Nomor anggota dengan anotasi
  const numY = 960, numX = 676, numSize = 50;
  const seg = [{ s: "FIDI", w: 118 }, { s: "-", w: 30 }, { s: "A", w: 42 }, { s: "-", w: 30 }, { s: "T", w: 40 }, { s: "-", w: 30 }, { s: "00012", w: 160 }];
  let cx = numX;
  const pos = seg.map((g) => { const p = { x: cx, w: g.w, s: g.s }; cx += g.w; return p; });
  const notes = [{ i: 0, t: "Kode kartu" }, { i: 2, t: "Jenis" }, { i: 4, t: "Wilayah" }, { i: 6, t: "No. registrasi" }];
  const numBlock = `${pos.map((p) => tx(p.x + p.w / 2, numY, numSize, p.s === "-" ? "#b9b7c4" : NAVY, p.s, 700, 'text-anchor="middle"')).join("")}
    ${notes.map((n, k) => {
      const p = pos[n.i], mx = p.x + p.w / 2, ly = numY + 30 + (k % 2) * 26;
      return `<path d="M${p.x + 4} ${numY + 16} H${p.x + p.w - 4}" stroke="${n.i === 2 ? ORANGE : NAVY}" stroke-width="3"/>
        <path d="M${mx} ${numY + 18} V${ly + 12}" stroke="${RULE}" stroke-width="1.5"/>
        ${tx(mx, ly + 34, 15, MUTED, n.t, 600, 'text-anchor="middle"')}`;
    }).join("")}`;
  const regions: [string, string][] = [["P", "Jakarta Pusat"], ["U", "Jakarta Utara"], ["B", "Jakarta Barat"], ["S", "Jakarta Selatan"], ["T", "Jakarta Timur"], ["K", "Kepulauan Seribu"]];
  const regTable = regions.map(([k, v], i) => {
    const x = numX + (i % 2) * 250, y = 1138 + Math.floor(i / 2) * 34;
    return `${tx(x, y, 19, NAVY, k, 700)}${tx(x + 30, y, 19, INK, v, 400)}`;
  }).join("");

  const steps: [string, string[]][] = [
    ["Klub terdaftar di FONI DKI Jakarta", ["Belum terdaftar? Hubungi Pengcab di wilayah klubmu."]],
    ["Klub mendata atletnya", ["Nama, tanggal lahir, kelas, dan foto wajah."]],
    ["Data diverifikasi pengurus", ["Nomor anggota diberikan otomatis."]],
    ["Kartu dibagikan oleh klub", ["Pengurus klub mengunduh kartu dan", "membagikannya ke atlet."]],
  ];
  let sy = 904;
  const stepBlock = steps.map(([h, sub], i) => {
    const y = sy;
    sy += 34 + sub.length * 26 + 16;
    return `${tx(L, y, 22, ORANGE, `${i + 1}`, 700)}${tx(L + 34, y, 22, INK, h, 700)}${lines(L + 34, y + 30, 19, 26, MUTED, sub)}`;
  }).join("");

  const col3 = (RX - L - 2 * 48) / 3;
  const use: [string, string[]][] = [
    ["Registrasi ulang", ["Tunjukkan QR FiDi kepada petugas.", "Setelah dipindai, kamu langsung", "tercatat hadir. Jika HP atau kartu", "tertinggal, sebutkan nama, nomor", "FiDi, atau klubmu."]],
    ["Cek keaslian", ["QR membuka halaman verifikasi", "resmi di fonijakarta.web.id, berisi", "nama, klub, dan status anggota."]],
    ["Simpan atau cetak", ["Simpan di galeri HP, atau cetak", "ukuran kartu 54 × 85,6 mm dengan", "skala 100%. Pastikan QR tidak", "terpotong dan tidak buram."]],
  ];
  const useBlock = use.map(([h, ls], i) => {
    const x = L + i * (col3 + 48);
    return `${tx(x, 1330, 22, INK, h, 700)}${lines(x, 1366, 18.5, 27, MUTED, ls)}`;
  }).join("");

  const cpBlock = CP.map(([wil, nama, hp], i) => {
    const x = 676 + (i % 2) * 250, y = 1608 + Math.floor(i / 2) * 54;
    return `${tx(x, y, 17, INK, wil, 700)}${tx(x, y + 25, 17, MUTED, `${hp} (${nama})`, 400)}`;
  }).join("");

  const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="176mm" height="250mm" viewBox="0 0 ${PW} ${PH}">
    <rect width="${PW}" height="${PH}" fill="${PAPER}"/>
    <rect width="${PW}" height="10" fill="${NAVY}"/><rect x="${L}" width="120" height="10" fill="${ORANGE}"/>
    <image href="${logo}" x="${L - 6}" y="52" width="${92 * LOGO_AR}" height="92"/>
    ${tx(RX, 92, 16, MUTED, "Informasi anggota", 600, 'text-anchor="end"')}
    ${tx(RX, 116, 16, MUTED, "fonijakarta.web.id", 400, 'text-anchor="end"')}
    ${rule(164)}

    ${wordmark(L, 214, 84)}
    ${tx(L + 2, 334, 16, MUTED, "FONI DKI IDENTITY", 700, 'letter-spacing="3"')}
    ${lines(L, 420, 50, 60, INK, ["Kartu anggota resmi", "untuk atlet FONI", "DKI Jakarta."], 700)}
    ${lines(L, 628, 21, 32, MUTED, ["FiDi diterbitkan FONI DKI Jakarta untuk atlet dari", "klub terdaftar. Setiap kartu punya nomor anggota", "dan kode QR untuk registrasi ulang kegiatan dan", "pengecekan keaslian."])}
    ${panel}

    ${rule(808)}
    ${label(L, 852, "Cara mendapatkan")}
    ${stepBlock}
    <rect x="636" y="840" width="1.5" height="372" fill="${RULE}"/>
    ${label(numX, 852, "Membaca nomor anggota")}
    ${numBlock}
    ${tx(numX, 1100, 17, MUTED, "Jenis A = atlet. Kode wilayah:", 400)}
    ${regTable}

    ${rule(1240)}
    ${label(L, 1284, "Penggunaan")}
    ${useBlock}

    ${rule(1528)}
    ${label(L, 1572, "Ketentuan")}
    ${lines(L, 1608, 19, 27, INK, ["Berlaku di wilayah DKI Jakarta, untuk kegiatan resmi", "atau yang direkomendasikan FONI DKI Jakarta, bagi", "atlet dari klub terdaftar. Nomor anggota tidak", "berubah selama masih menjadi anggota."])}
    ${label(676, 1572, "Pertanyaan seputar FiDi: Pengcab")}
    ${cpBlock}

    ${rule(1716)}
    ${tx(L, 1744, 15, MUTED, "FONI Pengprov DKI Jakarta", 600)}
    ${tx(RX, 1744, 15, MUTED, "Gambar kartu hanya contoh.", 400, 'text-anchor="end"')}
  </svg>`;
  const svgFile = `${OUT}/.poster-fidi-b5.svg`, raw = `${OUT}/.poster-raw.pdf`, pdfFile = `${OUT}/poster-fidi-b5.pdf`;
  writeFileSync(svgFile, poster);
  const { execFileSync } = await import("node:child_process");
  const { rmSync } = await import("node:fs");
  execFileSync("cairosvg", [svgFile, "-o", raw]);
  // Kompres gambar tersemat (logo, pita kartu) ke 300 dpi; teks & vektor tetap vektor.
  execFileSync("gs", ["-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.6", "-dPDFSETTINGS=/printer",
    "-dDetectDuplicateImages=true", "-dCompressFonts=true", "-dSubsetFonts=true", `-sOutputFile=${pdfFile}`, raw]);
  rmSync(raw); rmSync(svgFile);
  console.log(pdfFile.padEnd(52), `${Math.round(statSync(pdfFile).size / 1024)} KB`);
}
