/**
 * Teaser story (1080×1920) situs baru FONI DKI Jakarta, TANPA menyebut tautan/alamat situs.
 * 4 bingkai berurutan + versi tanpa nomor urut. Tidak menyebut CMS/SISDAT (materi promo publik).
 * Keluaran: assets/promo/teaser/ (gitignored lewat /assets/promo/)
 * Jalankan: npx tsx scripts/promo-teaser.mts
 */
import sharp, { type OverlayOptions } from "sharp";
import { mkdirSync } from "node:fs";

const OUT = "assets/promo/teaser";
mkdirSync(OUT, { recursive: true });
const W = 1080, H = 1920;
const NAVY = "#080859", ORANGE = "#f59e0b", MAG = "#e0287f";
const F = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const SHOTS = "assets/sosialisasi/_shots";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Kontur: elips konsentris dari satu pusat (tidak pernah bersilangan). */
const contours = (cx: number, cy: number, n: number, rx0: number, ry0: number, drx: number, dry: number, op = 0.07) =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx0 + i * drx}" ry="${ry0 + i * dry}" fill="none" stroke="rgba(255,255,255,${i % 4 === 3 ? op * 1.7 : op})" stroke-width="${i % 4 === 3 ? 3 : 2}"/>`).join("");

/** Lintasan orienteering sesuai kaidah: garis berhenti di tepi simbol, segitiga menunjuk pos 1, nomor di luar tikungan. */
function course(P: [number, number][], opt: { r?: number; sw?: number; op?: number; labels?: boolean; finish?: boolean } = {}) {
  const R = opt.r ?? 30, SW = opt.sw ?? 6, SR = R * 1.6, FI = R * 0.8, FO = R * 1.3, GAP = 8, op = opt.op ?? 1;
  const finish = opt.finish ?? true;
  const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1]];
  const unit = (v: number[]) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  const last = P.length - 1;
  const rad = (i: number) => (i === 0 ? SR * 0.6 : i === last && finish ? FO : R) + GAP;
  const legs = P.slice(1).map((b, k) => { const a = P[k], u = unit(sub(b, a));
    return `<line x1="${(a[0] + u[0] * rad(k)).toFixed(1)}" y1="${(a[1] + u[1] * rad(k)).toFixed(1)}" x2="${(b[0] - u[0] * rad(k + 1)).toFixed(1)}" y2="${(b[1] - u[1] * rad(k + 1)).toFixed(1)}" stroke="${MAG}" stroke-width="${SW}" stroke-linecap="round"/>`; }).join("");
  const [sx, sy] = P[0], d = unit(sub(P[1], P[0])), ang = Math.atan2(d[1], d[0]);
  const tri = [0, 1, 2].map((k) => { const t = ang + (k * 2 * Math.PI) / 3; return `${(sx + SR * Math.cos(t)).toFixed(1)},${(sy + SR * Math.sin(t)).toFixed(1)}`; }).join(" ");
  const ctrlIdx = P.map((_, i) => i).filter((i) => i > 0 && (i < last || !finish));
  const ctrls = ctrlIdx.map((i) => { const c = P[i];
    const uin = unit(sub(P[i - 1], c)), uout = i < last ? unit(sub(P[i + 1], c)) : [-uin[0], -uin[1]];
    let b = [-(uin[0] + uout[0]), -(uin[1] + uout[1])]; b = Math.hypot(b[0], b[1]) < 1e-3 ? [-uin[1], uin[0]] : unit(b);
    const lab = opt.labels === false ? "" : `<text x="${(c[0] + b[0] * (R + 34)).toFixed(1)}" y="${(c[1] + b[1] * (R + 34)).toFixed(1)}" fill="${MAG}" font-size="${Math.round(R * 1.25)}" font-weight="700" ${F} text-anchor="middle" dominant-baseline="central">${i}</text>`;
    return `<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="none" stroke="${MAG}" stroke-width="${SW}"/>${lab}`; }).join("");
  const [fx, fy] = P[last];
  const fin = finish ? `<circle cx="${fx}" cy="${fy}" r="${FI}" fill="none" stroke="${MAG}" stroke-width="${SW}"/><circle cx="${fx}" cy="${fy}" r="${FO}" fill="none" stroke="${MAG}" stroke-width="${SW}"/>` : "";
  return `<g opacity="${op}">${legs}<polygon points="${tri}" fill="none" stroke="${MAG}" stroke-width="${SW}" stroke-linejoin="round"/>${ctrls}${fin}</g>`;
}

const logoWhite = await (async () => {
  // Logo dalam kartu putih membulat
  const lg = await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(300).png().toBuffer();
  const meta = await sharp(lg).metadata();
  const pw = 300 + 56, ph = (meta.height ?? 130) + 40;
  const card = await sharp({ create: { width: pw, height: ph, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(`<svg width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="26" fill="#fff"/></svg>`) }, { input: lg, left: 28, top: 20 }]).png().toBuffer();
  return { buf: card, w: pw, h: ph };
})();

/** Ponsel berisi screenshot yang diburamkan (misteri). */
async function blurredPhone(shot: string, w: number, blur = 14) {
  const h = Math.round(w * 2.05), bez = Math.round(w * 0.045), r = Math.round(w * 0.14);
  const sw = w - bez * 2, sh = h - bez * 2;
  const scr = await sharp(`${SHOTS}/${shot}.png`).resize(sw, sh, { fit: "cover", position: "top" }).blur(blur).modulate({ brightness: 0.92 }).png().toBuffer();
  const mask = Buffer.from(`<svg width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" rx="${r - bez}" fill="#fff"/></svg>`);
  const scrRounded = await sharp(scr).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const frame = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="#0b0b14"/><rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="${r - 2}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3"/></svg>`);
  const island = Buffer.from(`<svg width="${w}" height="${h}"><rect x="${w / 2 - w * 0.13}" y="${bez + 18}" width="${w * 0.26}" height="${w * 0.07}" rx="${w * 0.035}" fill="#0b0b14"/></svg>`);
  return { buf: await sharp(frame).composite([{ input: scrRounded, left: bez, top: bez }, { input: island }]).png().toBuffer(), w, h };
}

const bg = (extra = "") => `<rect width="${W}" height="${H}" fill="${NAVY}"/>
  <radialGradient id="g" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#1b1b8a" stop-opacity=".9"/><stop offset="1" stop-color="${NAVY}" stop-opacity="0"/></radialGradient>
  <rect width="${W}" height="${H}" fill="url(#g)"/>${extra}`;

const progress = (i: number, n = 4) => Array.from({ length: n }, (_, k) => `<rect x="${80 + k * ((W - 160 - (n - 1) * 14) / n + 14)}" y="${H - 150}" width="${(W - 160 - (n - 1) * 14) / n}" height="6" rx="3" fill="${k <= i ? ORANGE : "rgba(255,255,255,.22)"}"/>`).join("");
const tag = (y: number) => `<text x="${W / 2}" y="${y}" ${F} font-size="40" font-weight="800" font-style="italic" fill="#fff" text-anchor="middle">Satu Peta, <tspan fill="${ORANGE}">Seribu Sinergi</tspan></text>`;
const pill = (x: number, y: number, t: string, center = true) => { const w = t.length * 17 + 56;
  return `<rect x="${center ? x - w / 2 : x}" y="${y}" width="${w}" height="56" rx="28" fill="none" stroke="${ORANGE}" stroke-opacity=".7" stroke-width="2"/><text x="${center ? x : x + w / 2}" y="${y + 37}" ${F} font-size="24" font-weight="700" letter-spacing="5" fill="${ORANGE}" text-anchor="middle">${esc(t)}</text>`; };
const lines = (x: number, y: number, arr: string[], size: number, lh: number, attrs = "") => arr.map((t, i) => `<text x="${x}" y="${y + i * lh}" ${F} font-size="${size}" ${attrs}>${t}</text>`).join("");

async function frame(name: string, svg: string, layers: OverlayOptions[] = [], withLogo = true) {
  const base = sharp(Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`));
  const comps: OverlayOptions[] = [...layers];
  if (withLogo) comps.push({ input: logoWhite.buf, left: Math.round(W / 2 - logoWhite.w / 2), top: 150 });
  await base.composite(comps).png().toFile(`${OUT}/${name}.png`);
  console.log(`${OUT}/${name}.png`);
}

/* 1 — Segera hadir */
await frame("teaser-1-segera", `${bg(contours(540, 1500, 10, 120, 70, 70, 44) + contours(980, 420, 6, 60, 40, 46, 30, 0.05))}
  ${course([[250, 1580], [430, 1420], [640, 1520], [830, 1360]], { r: 30, op: 0.95, finish: false })}
  ${pill(W / 2, 470, "SEGERA HADIR")}
  ${lines(W / 2, 680, ["Sesuatu yang baru", "sedang kami siapkan."], 92, 112, `font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="-2"`)}
  ${lines(W / 2, 960, ["Untuk klub, atlet, pelatih, dan seluruh", "pegiat orienteering Jakarta."], 38, 54, `fill="rgba(255,255,255,.78)" text-anchor="middle"`)}
  ${tag(1150)}
  ${progress(0)}`);

/* 2 — Satu peta (ponsel buram) */
const phone2 = await blurredPhone("mob-beranda", 470, 16);
await frame("teaser-2-satu-peta", `${bg(contours(540, 1180, 9, 160, 110, 64, 48))}
  ${lines(W / 2, 440, ["Semua jejak orienteering", "Jakarta, dalam <tspan fill='" + ORANGE + "'>satu peta.</tspan>"], 70, 86, `font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="-1.5"`)}
  <text x="${W / 2}" y="1700" ${F} font-size="34" fill="rgba(255,255,255,.75)" text-anchor="middle">Masih kami rahasiakan. Sedikit lagi.</text>
  ${progress(1)}`, [{ input: phone2.buf, left: Math.round(W / 2 - phone2.w / 2), top: 600 }]);

/* 3 — Petunjuk fitur (tanpa menyebut nama/tautan) */
const clues = [
  ["Direktori klub & tenaga ahli", "di enam wilayah"],
  ["Galeri peta orienteering", "lengkap dengan riwayat mapper"],
  ["Kalender kegiatan", "dan hasil lomba"],
  ["Berita & galeri prestasi", "kabar terbaru dari lapangan"],
  ["Kartu anggota digital", "dengan QR verifikasi"],
];
const pts: [number, number][] = [[150, 560], ...clues.map((_, i) => [150, 760 + i * 190] as [number, number])];
await frame("teaser-3-petunjuk", `${bg(contours(900, 1100, 8, 80, 120, 46, 70, 0.05))}
  ${pill(W / 2, 440, "PETUNJUK")}
  ${course(pts.slice(0, 2).concat(pts.slice(2)).map(([x, y], i) => [i === 0 ? 150 : 150, y]) as [number, number][], { r: 28, labels: false, finish: false })}
  ${clues.map(([a, b], i) => `<text x="150" y="${760 + i * 190 + 11}" ${F} font-size="30" font-weight="800" fill="${MAG}" text-anchor="middle">${i + 1}</text>
    <text x="230" y="${760 + i * 190 - 6}" ${F} font-size="44" font-weight="800" fill="#fff" letter-spacing="-.5">${esc(a)}</text>
    <text x="230" y="${760 + i * 190 + 44}" ${F} font-size="32" fill="rgba(255,255,255,.7)">${esc(b)}</text>`).join("")}
  <text x="${W / 2}" y="1720" ${F} font-size="40" font-weight="700" fill="#fff" text-anchor="middle">Tebak, apa yang akan hadir?</text>
  ${progress(2)}`);

/* 4 — Hampir finish */
await frame("teaser-4-hampir-finish", `${bg(contours(540, 980, 11, 70, 50, 52, 40))}
  ${course([[170, 1610], [330, 1440], [560, 1510], [760, 1330], [890, 1150]], { r: 32 })}
  ${pill(W / 2, 470, "SEBENTAR LAGI")}
  ${lines(W / 2, 680, ["Finish sudah", "di depan mata."], 104, 120, `font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="-2.5"`)}
  <text x="${W / 2}" y="${960}" ${F} font-size="38" fill="rgba(255,255,255,.8)" text-anchor="middle">Nantikan pengumumannya di akun resmi kami.</text>
  ${tag(1720)}
  ${progress(3)}`);

console.log("selesai");
