// Gambar promosi peluncuran website (Instagram 4:5, 1080×1350) -> assets/launch/
// Gaya: putih, lembut, editorial; tiap gambar komposisi berbeda dengan elemen antarmuka
// dan motif orienteering (kontur, lintasan, bendera kontrol). Jalankan: node scripts/launch-images.mjs
import sharp from "sharp";
import { readFileSync, mkdirSync, statSync } from "node:fs";

const W = 1080, H = 1350;
const NAVY = "#080859", ORANGE = "#faae47", INK = "#0f172a", MUTED = "#64748b", LINE = "#e2e8f0", SOFT = "#f8fafc", MIST = "#eef2f7";
const OUT = "assets/launch";
mkdirSync(OUT, { recursive: true });
const logo = "data:image/png;base64," + readFileSync("public/logo/logofonidki.png").toString("base64");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const HEAD = `font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700"`;
const DEMI = `font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="600"`;
const BODY = `font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="500"`;
const t = (x, y, size, fill, str, extra = "", w = BODY) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${w} ${extra}>${esc(str)}</text>`;
const lines = (x, y, size, fill, arr, lh, w = BODY, extra = "") => arr.map((l, i) => t(x, y + i * lh, size, fill, l, extra, w)).join("");

/* ---------- motif orienteering ---------- */
const flag = (x, y, s = 28, rot = 0) => `<g transform="rotate(${rot} ${x + s / 2} ${y + s / 2})"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="5" fill="#fff" stroke="${LINE}"/><path d="M${x + 2} ${y + s - 2} L${x + s - 2} ${y + 2} L${x + s - 2} ${y + s - 2} Z" fill="${ORANGE}"/></g>`;
const contour = (cx, cy, n, r0, step, op, sw = 1.4) => Array.from({ length: n }, (_, i) => {
  const r = r0 + i * step, k = 0.16 + (i % 3) * 0.07;
  return `<path d="M${cx - r} ${cy} C${cx - r} ${cy - r * (0.55 + k)}, ${cx - r * (0.45 - k)} ${cy - r}, ${cx} ${cy - r} S${cx + r} ${cy - r * (0.6 - k)}, ${cx + r} ${cy} S${cx + r * (0.5 + k)} ${cy + r}, ${cx} ${cy + r} S${cx - r} ${cy + r * (0.55 + k)}, ${cx - r} ${cy} Z" fill="none" stroke="${NAVY}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
}).join("");
const control = (x, y, r = 22, label) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#d946ef" stroke-opacity="0" /><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${NAVY}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r - 8}" fill="none" stroke="${ORANGE}" stroke-width="3"/>${label ? t(x, y + 6, 16, NAVY, label, 'text-anchor="middle"', HEAD) : ""}`;
const MAGENTA = "#e0399b";
/** Overprint lintasan orienteering magenta (seperti banner bawaan klub di situs). */
const overprint = (pts, r = 30, sw = 5) => {
  const [s0, ...rest] = pts; const fin = rest.pop();
  const trim = (a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return `<line x1="${a[0] + (dx / d) * ra}" y1="${a[1] + (dy / d) * ra}" x2="${b[0] - (dx / d) * rb}" y2="${b[1] - (dy / d) * rb}"/>`; };
  const legs = pts.slice(0, -1).map((p, i) => trim(p, pts[i + 1], r * 1.05, i === pts.length - 2 ? r * 1.45 : r)).join("");
  return `<g fill="none" stroke="${MAGENTA}" stroke-width="${sw}" stroke-linecap="round" opacity="0.9">${legs}<path d="M${s0[0]} ${s0[1] - r} L${s0[0] + r * 0.9} ${s0[1] + r * 0.55} L${s0[0] - r * 0.9} ${s0[1] + r * 0.55} Z"/>${rest.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}<circle cx="${fin[0]}" cy="${fin[1]}" r="${r * 0.95}"/><circle cx="${fin[0]}" cy="${fin[1]}" r="${r * 1.4}"/></g>`;
};
const route = (pts, dashed = true) => `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${NAVY}" stroke-opacity="0.45" stroke-width="3" ${dashed ? 'stroke-dasharray="10 10"' : ""} stroke-linejoin="round"/>`;
const sticker = (x, y, text, rot = -4) => `<g transform="rotate(${rot} ${x} ${y})"><rect x="${x}" y="${y}" width="${text.length * 13 + 44}" height="44" rx="10" fill="${ORANGE}"/><text x="${x + 22}" y="${y + 29}" font-size="19" letter-spacing="1.5" fill="${NAVY}" ${HEAD}>${esc(text)}</text></g>`;
const badge2027 = (x, y) => `<rect x="${x}" y="${y}" width="150" height="34" rx="17" fill="${NAVY}"/>${t(x + 75, y + 23, 15, "#fff", "SEGERA · 2027", 'text-anchor="middle" letter-spacing="2"', HEAD)}`;

/* ---------- elemen antarmuka ---------- */
const shadow = `<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="${NAVY}" flood-opacity="0.12"/></filter>`;
const browser = (x, y, w, h, inner) => `<g filter="url(#sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#fff" stroke="${LINE}"/></g>
  <rect x="${x}" y="${y}" width="${w}" height="52" rx="22" fill="${SOFT}"/><rect x="${x}" y="${y + 30}" width="${w}" height="22" fill="${SOFT}"/><rect x="${x}" y="${y + 51}" width="${w}" height="1" fill="${LINE}"/>
  <circle cx="${x + 26}" cy="${y + 26}" r="6" fill="#fca5a5"/><circle cx="${x + 46}" cy="${y + 26}" r="6" fill="#fde68a"/><circle cx="${x + 66}" cy="${y + 26}" r="6" fill="#86efac"/>
  <rect x="${x + 96}" y="${y + 13}" width="${w - 128}" height="26" rx="13" fill="#fff" stroke="${LINE}"/>${t(x + 112, y + 31, 14, MUTED, "fonijakarta.web.id")}
  <g transform="translate(${x} ${y + 52})">${inner}</g>`;
const phone = (x, y, w, h, inner) => `<g filter="url(#sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="44" fill="${INK}"/></g><rect x="${x + 10}" y="${y + 10}" width="${w - 20}" height="${h - 20}" rx="36" fill="#fff"/><rect x="${x + w / 2 - 50}" y="${y + 20}" width="100" height="22" rx="11" fill="${INK}"/><g transform="translate(${x + 10} ${y + 52})">${inner}</g>`;
const bar = (x, y, w, h = 10, fill = MIST, rx = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const avatar = (x, y, r, i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${["#c7d2fe", "#fde68a", "#bbf7d0", "#fecaca", "#bae6fd"][i % 5]}"/><circle cx="${x}" cy="${y - r * 0.2}" r="${r * 0.36}" fill="#fff" fill-opacity="0.9"/><path d="M${x - r * 0.62} ${y + r * 0.9} a${r * 0.62} ${r * 0.62} 0 0 1 ${r * 1.24} 0 Z" fill="#fff" fill-opacity="0.9"/>`;
const chip = (x, y, text, bg = MIST, fg = NAVY) => `<rect x="${x}" y="${y}" width="${text.length * 9.2 + 24}" height="28" rx="14" fill="${bg}"/>${t(x + 12, y + 19, 14, fg, text, "", DEMI)}`;

const header = `<rect x="0" y="0" width="${W}" height="12" fill="${NAVY}"/><rect x="0" y="12" width="${W}" height="3" fill="${ORANGE}"/>
  <image href="${logo}" x="64" y="66" width="200" height="86" preserveAspectRatio="xMidYMid slice"/>
  <rect x="282" y="74" width="2" height="70" fill="${LINE}"/>
  ${t(304, 104, 26, NAVY, "FONI DKI Jakarta", "", HEAD)}${t(304, 134, 17, MUTED, "Federasi Orienteering Nasional Indonesia")}`;
const footer = (step, total, cta = "fonijakarta.web.id") => `<rect x="72" y="1210" width="936" height="1.5" fill="${LINE}"/>
  ${t(72, 1262, 30, NAVY, cta, "", HEAD)}${t(72, 1298, 18, MUTED, "Develope by JCD · jcdigital.co.id")}${t(1008, 1298, 18, MUTED, `${step} / ${total}`, 'text-anchor="end"')}`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${shadow}</defs><rect width="${W}" height="${H}" fill="#fff"/>${body}</svg>`;

/* ---------- 1. Sampul: headline + jendela browser ---------- */
const s1 = (n, N) => svg(`${contour(1010, 120, 8, 60, 48, 0.07)}${header}
  ${sticker(72, 206, "SEGERA HADIR · 2027", -3)}
  ${lines(72, 352, 74, INK, ["Website resmi", "FONI DKI Jakarta"], 84, HEAD, 'letter-spacing="-2"')}
  ${lines(72, 486, 27, MUTED, ["Berita, event, peta, klub, atlet, dan tenaga ahli", "orienteering DKI Jakarta dalam satu alamat."], 40)}
  ${browser(72, 590, 936, 560, `
    ${bar(28, 24, 70, 14, NAVY)}${bar(760, 22, 60, 18, MIST, 9)}${bar(830, 22, 60, 18, MIST, 9)}
    ${t(28, 118, 44, INK, "Satu Peta,", "", HEAD)}${t(28, 166, 44, NAVY, "Seribu Sinergi", "", HEAD)}
    ${bar(28, 190, 420, 10)}${bar(28, 210, 360, 10)}
    <rect x="28" y="240" width="150" height="38" rx="19" fill="${NAVY}"/>${t(103, 265, 15, "#fff", "Jelajahi", 'text-anchor="middle"', DEMI)}
    <clipPath id="panel1"><rect x="520" y="92" width="388" height="186" rx="18"/></clipPath><rect x="520" y="92" width="388" height="186" rx="18" fill="${MIST}"/><g clip-path="url(#panel1)">${contour(714, 185, 5, 26, 22, 0.35, 2)}</g>${control(640, 150, 16)}${control(770, 220, 16)}${route([[640, 150], [700, 205], [770, 220]], false)}
    ${[0, 1, 2, 3].map((i) => `<rect x="${28 + i * 222}" y="312" width="206" height="150" rx="16" fill="#fff" stroke="${LINE}"/><rect x="${28 + i * 222}" y="312" width="206" height="78" rx="16" fill="${["#dbeafe", "#fef3c7", "#dcfce7", "#fee2e2"][i]}"/><rect x="${28 + i * 222}" y="370" width="206" height="20" fill="${["#dbeafe", "#fef3c7", "#dcfce7", "#fee2e2"][i]}"/>${bar(44 + i * 222, 406, 120, 11, INK)}${bar(44 + i * 222, 428, 160, 9)}`).join("")}
  `)}
  ${footer(n, N, "Nantikan di fonijakarta.web.id")}`);

/* ---------- 2. Publik: lintasan orienteering sebagai peta fitur ---------- */
const s2 = (n, N) => {
  const pts = [[150, 560], [420, 470], [600, 610], [430, 800], [690, 940]];
  const labels = [["Berita", "prestasi & kegiatan terbaru"], ["Events", "jadwal lomba & pendaftaran"], ["Galeri peta", "peta orienteering per wilayah"], ["Keanggotaan", "klub, atlet, tenaga ahli"], ["Profil", "visi, misi, pengurus"]];
  return svg(`${contour(220, 760, 11, 90, 54, 0.07, 1.8)}${contour(960, 1100, 6, 60, 50, 0.06)}${header}
  ${badge2027(858, 92)}
  ${t(72, 240, 20, ORANGE, "UNTUK PUBLIK", 'letter-spacing="3"', HEAD)}
  ${lines(72, 316, 66, INK, ["Ikuti lintasannya,", "semua ada di satu situs"], 76, HEAD, 'letter-spacing="-1.5"')}
  ${route([[100, 560], ...pts])}
  <polygon points="88,548 112,548 100,572" fill="${NAVY}" transform="rotate(-20 100 560)"/>
  <g transform="translate(690 940)"><circle r="40" fill="none" stroke="${NAVY}" stroke-width="3" stroke-opacity="0.35"/><circle r="52" fill="none" stroke="${NAVY}" stroke-width="3" stroke-opacity="0.2"/></g>
  ${pts.map((p, i) => `${control(p[0], p[1], 24, String(i + 1))}
    <rect x="${p[0] + 34}" y="${p[1] - 34}" width="${Math.max(labels[i][0].length, labels[i][1].length) * 11 + 30}" height="68" rx="14" fill="#fff" stroke="${LINE}" filter="url(#sh)"/>
    ${t(p[0] + 50, p[1] - 8, 24, INK, labels[i][0], "", HEAD)}${t(p[0] + 50, p[1] + 20, 16, MUTED, labels[i][1])}`).join("")}
  ${t(72, 1130, 22, MUTED, "Semua dapat diakses tanpa akun, dari ponsel maupun komputer.")}
  ${footer(n, N)}`);
};

/* ---------- 3. Keanggotaan: kartu profil klub ---------- */
const s3 = (n, N) => svg(`${contour(1010, 1240, 7, 70, 50, 0.06)}${header}
  ${badge2027(858, 92)}
  ${t(72, 240, 20, ORANGE, "KEANGGOTAAN", 'letter-spacing="3"', HEAD)}
  ${lines(72, 316, 66, INK, ["Setiap klub punya", "halaman profilnya"], 76, HEAD, 'letter-spacing="-1.5"')}
  ${lines(72, 444, 25, MUTED, ["Logo, banner, profil & pengurus, daftar atlet dengan foto,", "kelas, IOF ID, dan poin sesuai ketentuan Pengurus Provinsi."], 36)}
  <g filter="url(#sh)"><rect x="72" y="540" width="936" height="620" rx="26" fill="#fff" stroke="${LINE}"/></g>
  <clipPath id="banner3"><rect x="72" y="540" width="936" height="150" rx="26"/></clipPath><rect x="72" y="540" width="936" height="150" rx="26" fill="${NAVY}"/><rect x="72" y="640" width="936" height="50" fill="${NAVY}"/>
  <g clip-path="url(#banner3)"><g opacity="0.55">${contour(300, 600, 7, 40, 34, 0.25, 1.6)}</g>${overprint([[370, 700], [480, 572], [590, 668], [680, 560]], 34, 5)}</g>
  <g filter="url(#sh)"><rect x="760" y="566" width="228" height="80" rx="14" fill="#fff"/></g>
  <image href="${logo}" x="768" y="582" width="72" height="48" preserveAspectRatio="xMidYMid slice"/><rect x="848" y="584" width="1.5" height="44" fill="${LINE}"/>
  ${t(860, 600, 11.5, NAVY, "FONI DKI JAKARTA", 'letter-spacing="0.3"', HEAD)}${t(860, 617, 9, MUTED, "KLUB ORIENTEERING", 'letter-spacing="1"', DEMI)}${t(860, 632, 9, "#d97f0f", "JAKARTA SELATAN", 'letter-spacing="1"', HEAD)}
  <circle cx="160" cy="690" r="54" fill="#fff"/><circle cx="160" cy="690" r="44" fill="${ORANGE}"/>${t(160, 701, 28, NAVY, "OC", 'text-anchor="middle"', HEAD)}
  ${t(236, 740, 32, INK, "Jakarta Orienteering Club", "", HEAD)}
  ${chip(236, 756, "Jakarta Selatan")}${chip(392, 756, "Klub terdaftar", "#dcfce7", "#15803d")}
  ${[["Atlet", "18"], ["Putra", "11"], ["Putri", "7"]].map(([l, v], i) => `<rect x="${708 + i * 100}" y="714" width="88" height="70" rx="14" fill="${SOFT}" stroke="${LINE}"/>${t(752 + i * 100, 752, 26, INK, v, 'text-anchor="middle"', HEAD)}${t(752 + i * 100, 774, 12, MUTED, l.toUpperCase(), 'text-anchor="middle" letter-spacing="1.5"', DEMI)}`).join("")}
  <rect x="104" y="818" width="872" height="1" fill="${LINE}"/>
  ${["Nama", "Kelas", "Poin"].map((h, i) => t([104, 560, 900][i], 848, 12, MUTED, h.toUpperCase(), `letter-spacing="2" ${i === 2 ? 'text-anchor="end"' : ""}`, DEMI)).join("")}
  ${[["Andi Saputra", "M21", "1.200", "33336"], ["Citra Kirana", "W21", "1.100", "41872"], ["Fajar Nugraha", "M18", "920", ""], ["Manda Sari", "W35", "–", "52019"]].map((r, i) => {
    const y = 896 + i * 62;
    return `${avatar(124, y - 8, 20, i)}${r[3] ? `${t(160, y - 10, 21, INK, r[0], "", DEMI)}${t(160, y + 12, 13, MUTED, `IOF ID ${r[3]} ↗`, "", DEMI)}` : t(160, y - 1, 21, INK, r[0], "", DEMI)}<rect x="560" y="${y - 24}" width="54" height="30" rx="8" fill="${MIST}"/>${t(587, y - 3, 15, NAVY, r[1], 'text-anchor="middle"', HEAD)}${t(900, y - 1, 21, r[2] === "–" ? "#cbd5e1" : INK, r[2], 'text-anchor="end"', HEAD)}${i < 3 ? `<rect x="104" y="${y + 20}" width="872" height="1" fill="${MIST}"/>` : ""}`;
  }).join("")}
  ${footer(n, N, "fonijakarta.web.id/keanggotaan")}`);

/* ---------- 4. Pengurus Cabang: ponsel dashboard ---------- */
const s4 = (n, N) => svg(`${contour(1000, 1200, 8, 60, 50, 0.06)}${header}
  ${badge2027(858, 92)}
  ${t(72, 240, 20, ORANGE, "UNTUK PENGURUS CABANG", 'letter-spacing="3"', HEAD)}
  ${lines(72, 316, 62, INK, ["Data wilayah Anda,", "di tangan Anda"], 70, HEAD, 'letter-spacing="-1.5"')}
  ${lines(72, 430, 24, MUTED, ["Satu akun per Pengurus Cabang", "wilayah DKI Jakarta untuk:"], 34)}
  ${[["Klub & atlet", "tambah, ubah, poin, IOF ID"], ["Tenaga ahli & peta", "daftarkan yang baru"], ["Pengajuan klub", "setujui, tolak, minta perbaikan"], ["Usulan ke provinsi", "event, peta, sertifikasi"], ["Notifikasi", "tahu lebih dulu"]].map(([a, b], i) => {
    const y = 530 + i * 92;
    return `${flag(72, y - 22, 26)}${t(116, y, 24, INK, a, "", HEAD)}${t(116, y + 28, 17, MUTED, b)}`;
  }).join("")}
  ${phone(640, 300, 368, 790, `
    ${t(28, 36, 12, MUTED, "DASHBOARD · JAKARTA SELATAN", 'letter-spacing="1.5"', DEMI)}${t(28, 68, 24, INK, "Selamat datang", "", HEAD)}
    <rect x="28" y="88" width="292" height="54" rx="12" fill="#fff7e6" stroke="#fde3b0"/><circle cx="52" cy="115" r="6" fill="${ORANGE}"/>${t(68, 110, 13, INK, "3 pengajuan klub menunggu", "", DEMI)}${t(68, 128, 12, MUTED, "Tinjau sekarang →")}
    ${[["Klub", "8"], ["Atlet", "64"], ["SDM", "5"], ["Peta", "4"]].map(([l, v], i) => `<rect x="${28 + (i % 2) * 150}" y="${160 + Math.floor(i / 2) * 84}" width="142" height="72" rx="14" fill="${SOFT}" stroke="${LINE}"/><rect x="${42 + (i % 2) * 150}" y="${176 + Math.floor(i / 2) * 84}" width="28" height="28" rx="8" fill="${NAVY}"/>${t(80 + (i % 2) * 150, 198 + Math.floor(i / 2) * 84, 22, INK, v, "", HEAD)}${t(80 + (i % 2) * 150, 216 + Math.floor(i / 2) * 84, 11, MUTED, l.toUpperCase(), 'letter-spacing="1.5"', DEMI)}`).join("")}
    ${t(28, 356, 12, MUTED, "PENGAJUAN MENUNGGU", 'letter-spacing="1.5"', DEMI)}
    ${["Tambah atlet · Selatan OC", "Ubah profil · Ragunan Club", "Tambah atlet · Selatan OC"].map((s, i) => `<rect x="28" y="${370 + i * 58}" width="292" height="48" rx="12" fill="#fff" stroke="${LINE}"/>${avatar(52, 394 + i * 58, 12, i)}${t(74, 399 + i * 58, 12, INK, s, "", DEMI)}<rect x="258" y="${384 + i * 58}" width="52" height="20" rx="10" fill="#fff7e6"/>${t(284, 398 + i * 58, 10, "#b45309", "Menunggu", 'text-anchor="middle"', DEMI)}`).join("")}
    ${[0, 1, 2, 3].map((i) => `<rect x="${44 + i * 76}" y="590" width="40" height="40" rx="12" fill="${i === 0 ? NAVY : MIST}"/>`).join("")}
  `)}
  ${footer(n, N, "Masuk di fonijakarta.web.id/admin")}`);

/* ---------- 5. Pengurus Klub: tiket pengajuan + alur status ---------- */
const s5 = (n, N) => svg(`${contour(1000, 120, 8, 60, 48, 0.07)}${header}
  ${badge2027(858, 92)}
  ${t(72, 240, 20, ORANGE, "UNTUK PENGURUS KLUB", 'letter-spacing="3"', HEAD)}
  ${lines(72, 316, 62, INK, ["Ajukan, pantau,", "selesai"], 70, HEAD, 'letter-spacing="-1.5"')}
  ${lines(72, 430, 25, MUTED, ["Satu akun per klub terdaftar di FONI DKI Jakarta. Semua", "perubahan diajukan, lalu ditinjau Pengurus Cabang wilayah Anda."], 36)}
  <g filter="url(#sh)"><rect x="72" y="540" width="560" height="470" rx="24" fill="#fff" stroke="${LINE}"/></g>
  <rect x="72" y="540" width="560" height="6" rx="3" fill="${ORANGE}"/>
  ${t(104, 594, 12, MUTED, "PENGAJUAN · EVENT / KEGIATAN", 'letter-spacing="2"', DEMI)}
  ${t(104, 632, 26, INK, "Latihan Bersama Ragunan", "", HEAD)}
  ${[["Tanggal", "14 Mar 2027"], ["Lokasi", "Taman Margasatwa Ragunan"], ["Peserta", "± 40 orang"], ["Penanggung jawab", "Dimas · 0812-xxxx"]].map(([k, v], i) => `${t(104, 684 + i * 46, 14, MUTED, k.toUpperCase(), 'letter-spacing="1.5"', DEMI)}${t(300, 684 + i * 46, 19, INK, v, "", DEMI)}<rect x="104" y="${698 + i * 46}" width="496" height="1" fill="${MIST}"/>`).join("")}
  ${t(104, 896, 14, MUTED, "LAMPIRAN", 'letter-spacing="1.5"', DEMI)}
  ${["proposal.pdf", "surat-izin.pdf", "denah.jpg"].map((f, i) => `<rect x="${104 + i * 166}" y="910" width="154" height="40" rx="10" fill="${SOFT}" stroke="${LINE}"/><rect x="${118 + i * 166}" y="920" width="16" height="20" rx="3" fill="${NAVY}"/>${t(144 + i * 166, 936, 13, INK, f, "", DEMI)}`).join("")}
  ${t(668, 578, 12, MUTED, "STATUS", 'letter-spacing="2"', DEMI)}
  <rect x="688" y="606" width="3" height="330" fill="${LINE}"/>
  ${[["Diajukan", "Sen, 10:12", true], ["Ditinjau cabang", "Sen, 14:40", true], ["Perlu perbaikan", "catatan: lengkapi denah", true], ["Diajukan ulang", "Sel, 08:05", true], ["Disetujui", "Sel, 09:30 · notifikasi terkirim", false]].map(([a, b, done], i) => {
    const y = 616 + i * 82;
    return `<circle cx="690" cy="${y}" r="14" fill="${i === 4 ? ORANGE : "#fff"}" stroke="${i === 4 ? ORANGE : NAVY}" stroke-width="3"/>${i === 4 ? `<path d="M684 ${y} l4 4 l8 -8" fill="none" stroke="${NAVY}" stroke-width="3" stroke-linecap="round"/>` : `<circle cx="690" cy="${y}" r="5" fill="${NAVY}"/>`}${t(716, y + 1, 19, INK, a, "", HEAD)}${t(716, y + 24, 14, MUTED, b)}`;
  }).join("")}
  ${t(72, 1100, 22, MUTED, "Dari profil klub, data atlet, hingga proposal kegiatan: satu alur yang sama.")}
  ${footer(n, N, "Masuk di fonijakarta.web.id/admin")}`);

/* ---------- 6. Cara akun: rute tiga kontrol ---------- */
const s6 = (n, N) => svg(`${contour(140, 1180, 9, 70, 52, 0.07, 1.8)}${header}
  ${badge2027(858, 92)}
  ${t(72, 240, 20, ORANGE, "CARA MENDAPATKAN AKUN", 'letter-spacing="3"', HEAD)}
  ${lines(72, 316, 62, INK, ["Tiga kontrol", "menuju akun Anda"], 70, HEAD, 'letter-spacing="-1.5"')}
  ${route([[150, 560], [560, 700], [300, 900], [820, 1010]])}
  ${[[150, 560, "Hubungi pengurus", ["Klub: ke Pengurus Cabang wilayah Anda.", "Cabang: ke Pengurus Provinsi DKI Jakarta."]], [560, 700, "Terima email & sandi", ["Dikirim langsung, tanpa verifikasi email.", "Ganti sandi kapan saja dari menu Akun."]], [300, 900, "Masuk & mulai", ["fonijakarta.web.id/admin", "Panduan lengkap tersedia di dalam."]]].map(([x, y, a, b], i) => `${control(x, y, 26, String(i + 1))}
    <g filter="url(#sh)"><rect x="${x + 44}" y="${y - 40}" width="${i === 1 ? 420 : 440}" height="96" rx="16" fill="#fff" stroke="${LINE}"/></g>
    ${t(x + 64, y - 8, 24, INK, a, "", HEAD)}${lines(x + 64, y + 20, 15, MUTED, b, 20)}`).join("")}
  <g transform="translate(820 1010)"><circle r="34" fill="none" stroke="${NAVY}" stroke-width="3" stroke-opacity="0.4"/><circle r="46" fill="none" stroke="${NAVY}" stroke-width="3" stroke-opacity="0.22"/>${flag(-13, -13, 26)}</g>
  ${t(72, 1120, 22, MUTED, "Pastikan klub Anda sudah terdaftar resmi di FONI DKI Jakarta.")}
  ${footer(n, N, "Satu Peta, Seribu Sinergi")}`);

/* ---------- 0. Ringkasan: poster tiga kolom ---------- */
const s0 = () => svg(`${contour(1010, 120, 8, 60, 48, 0.07)}${contour(80, 1250, 6, 60, 50, 0.06)}${header}
  ${badge2027(858, 92)}
  ${lines(72, 292, 60, INK, ["Satu website untuk", "orienteering DKI Jakarta"], 68, HEAD, 'letter-spacing="-1.5"')}
  ${t(72, 410, 24, MUTED, "Informasi untuk publik, pengelolaan berjenjang dari provinsi hingga klub.")}
  ${[["Publik", "tanpa akun", ["Berita & prestasi", "Jadwal event", "Galeri peta per wilayah", "Direktori klub & atlet", "Tenaga ahli & sertifikasi", "Profil pengurus"], "#dbeafe"], ["Pengurus Cabang", "akun per wilayah", ["Kelola klub & atlet", "Tenaga ahli & peta", "Tinjau pengajuan klub", "Usulan & laporan", "Kartu anggota FIDI", "Panduan di aplikasi"], "#fef3c7"], ["Pengurus Klub", "satu akun per klub", ["Profil, kontak & pengurus", "Atlet: foto, poin, IOF ID", "Pengajuan + lampiran", "Pantau status", "Kartu anggota FIDI", "Akses dari ponsel"], "#dcfce7"]].map(([h, sub, items, tint], i) => {
    const x = 72 + i * 318;
    return `<g filter="url(#sh)"><rect x="${x}" y="470" width="300" height="490" rx="24" fill="#fff" stroke="${LINE}"/></g>
      <rect x="${x}" y="470" width="300" height="112" rx="24" fill="${tint}"/><rect x="${x}" y="540" width="300" height="42" fill="${tint}"/>
      ${flag(x + 24, 494, 26)}${t(x + 24, 554, 24, INK, h, "", HEAD)}${t(x + 24, 576, 14, MUTED, sub, "", DEMI)}
      ${items.map((it, j) => `${t(x + 24, 632 + j * 56, 18, INK, it, "", DEMI)}<rect x="${x + 24}" y="${646 + j * 56}" width="252" height="1" fill="${MIST}"/>`).join("")}
      `;
  }).join("")}
  <rect x="72" y="1000" width="936" height="110" rx="20" fill="${SOFT}" stroke="${LINE}"/>
  ${flag(100, 1028, 28)}${t(146, 1046, 22, INK, "Akun pengurus diberikan berjenjang", "", HEAD)}${t(146, 1078, 17, MUTED, "Klub meminta ke Pengurus Cabang wilayahnya; cabang meminta ke Pengurus Provinsi DKI Jakarta.")}
  ${footer(1, 1, "Nantikan di fonijakarta.web.id")}`);

const jobs = [["00-ringkasan-semua-fitur", s0()], ...[s1, s2, s3, s4, s5, s6].map((f, i) => [`${String(i + 1).padStart(2, "0")}-${["sampul", "publik", "keanggotaan", "pengurus-cabang", "pengurus-klub", "cara-akun"][i]}`, f(i + 1, 6)])];
let total = 0;
for (const [name, markup] of jobs) {
  const file = `${OUT}/${name}.png`;
  await sharp(Buffer.from(markup), { density: 144 }).resize(W, H).png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 }).toFile(file);
  const kb = Math.round(statSync(file).size / 1024); total += kb;
  console.log(file.padEnd(46), `${kb} KB`);
}
console.log("total", total, "KB");
