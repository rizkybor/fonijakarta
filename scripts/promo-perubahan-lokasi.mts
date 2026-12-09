/**
 * Pengumuman perubahan lokasi Pra Seleksi I (13 Desember 2026): GOR Ciracas tidak lagi digunakan;
 * lokasi baru BELUM diumumkan (diumumkan Kamis, 10 Desember 2026 pukul 20.00 WIB). Jangan tampilkan nama/alamat lokasi baru di sini.
 * Keluaran: feed 1080×1350, story 1080×1920, caption.md di assets/promo/perubahan-lokasi/ (gitignored).
 * Gaya selaras dengan scripts/promo-praseleksi.mts.
 * Jalankan: npx tsx scripts/promo-perubahan-lokasi.mts
 */
import sharp from "sharp";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { topoLines } from "../src/lib/topo";
import { logoRow } from "./praseleksi-logos.mjs";

const OUT = "assets/promo/perubahan-lokasi";
mkdirSync(OUT, { recursive: true });

const W = 1080;
const BG = "#f5f5f7", TXT = "#1d1d1f", SUB = "#6e6e73", EYE = "#bf4800", NAVY = "#080859", ORANGE = "#faae47", LINE = "#e5e5ea", MUTE = "#a1a1a6";
const FONT = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif"`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const t = (x: number, y: number, size: number, fill: string, s: string, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT} font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const c = (y: number, size: number, fill: string, s: string, weight = 600, extra = "") => t(540, y, size, fill, s, weight, `text-anchor="middle" ${extra}`);
const soft = `<filter id="soft" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="30" stdDeviation="36" flood-color="#000" flood-opacity="0.11"/></filter>`;
const card = (x: number, y: number, w: number, h: number, r = 36) => `<g filter="url(#soft)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff"/></g>`;
const bg = (h: number, seed: number) => `<g fill="none" stroke="${NAVY}" stroke-opacity="0.05" stroke-linejoin="round">${topoLines(W, h, [{ x: 540, y: h * 0.55, r: 600, rings: 10, seed }]).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("")}</g>`;
const pin = (x: number, y: number, col: string, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 37 C20 37 8 25 8 16 a12 12 0 0 1 24 0 C32 25 20 37 20 37 Z"/><circle cx="20" cy="16" r="4.5"/></g>`;
const cal = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})" fill="none" stroke="${NAVY}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="32" height="28" rx="6"/><path d="M4 16 H36 M12 4 V11 M28 4 V11"/></g>`;

const LAMA = { tempat: "GOR Ciracas", kota: "Jakarta Timur" };
const UMUM = { hari: "Kamis, 10 Desember 2026", jam: "20.00 WIB" };
const WAKTU = { tgl: "Minggu, 13 Desember 2026", jam: "06.00 WIB s.d. selesai" };

/** Isi kartu lokasi (lama dicoret → baru) mulai y; kembalikan markup. Lebar kartu 860 di x=110. */
const locationCard = (y: number) => {
  const oldW = 212; // perkiraan lebar "GOR Ciracas" 34px bold untuk garis coret
  return `${card(110, y, 860, 640)}
    ${t(150, y + 66, 20, MUTE, "SEBELUMNYA", 700, 'letter-spacing="2.5"')}
    ${t(150, y + 112, 34, MUTE, LAMA.tempat, 700)}${t(150 + oldW + 18, y + 112, 26, MUTE, LAMA.kota, 500)}
    <rect x="148" y="${y + 100}" width="${oldW + 4}" height="3.5" rx="1.75" fill="#d93025"/>
    <g fill="none" stroke="${ORANGE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M170 ${y + 146} V${y + 200} M156 ${y + 186} L170 ${y + 200} L184 ${y + 186}"/></g>
    <rect x="130" y="${y + 222}" width="820" height="246" rx="26" fill="#fff4e0"/>
    ${t(170, y + 274, 20, EYE, "LOKASI BARU", 800, 'letter-spacing="2.5"')}
    ${pin(166, y + 300, NAVY, 1.15)}
    ${t(226, y + 336, 42, NAVY, "Diumumkan Kamis,", 800, 'letter-spacing="-0.5"')}
    ${t(226, y + 386, 42, NAVY, "10 Desember 2026", 800, 'letter-spacing="-0.5"')}
    <text x="226" y="${y + 434}" ${FONT}><tspan font-size="26" font-weight="800" fill="${EYE}">Pukul ${UMUM.jam}</tspan><tspan font-size="23" font-weight="500" fill="${TXT}" dx="8">· pantau akun FONI DKI &amp; Pengcab.</tspan></text>
    <rect x="150" y="${y + 500}" width="780" height="2" fill="${LINE}"/>
    ${cal(150, y + 528)}
    ${t(212, y + 552, 30, TXT, WAKTU.tgl, 700)}
    ${t(212, y + 590, 23, SUB, `${WAKTU.jam} · tanggal & waktu tetap`, 500)}`;
};

const header = (logoY: number) => `${logoRow(W / 2, logoY, 62, 52)}`;
const pill = (y: number) => `<rect x="${540 - 170}" y="${y}" width="340" height="52" rx="26" fill="${ORANGE}"/>${c(y + 35, 22, NAVY, "PERUBAHAN LOKASI", 800, 'letter-spacing="3"')}`;

const feed = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="1350" viewBox="0 0 ${W} 1350"><defs>${soft}</defs>
  <rect width="${W}" height="1350" fill="${BG}"/>${bg(1350, 5)}
  ${header(66)}
  ${pill(178)}
  ${c(312, 76, TXT, "Pra Seleksi I", 700, 'letter-spacing="-2"')}
  ${c(398, 76, TXT, "pindah lokasi.", 700, 'letter-spacing="-2"')}
  ${c(462, 28, SUB, "Tanggal dan waktu tetap. Lokasi baru diumumkan", 500)}
  ${c(502, 28, SUB, "Kamis, 10 Desember 2026, pukul 20.00 WIB.", 500)}
  ${locationCard(560)}
  ${t(72, 1290, 22, MUTE, "FONI Pengprov DKI Jakarta", 600)}${t(1008, 1290, 22, MUTE, "fonijakarta.web.id", 600, 'text-anchor="end"')}
</svg>`;

// Story: zona aman antara y≈220 dan y≈1700
const story = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="1920" viewBox="0 0 ${W} 1920"><defs>${soft}</defs>
  <rect width="${W}" height="1920" fill="${BG}"/>${bg(1920, 8)}
  ${header(230)}
  ${pill(390)}
  ${c(540, 88, TXT, "Pra Seleksi I", 700, 'letter-spacing="-2"')}
  ${c(640, 88, TXT, "pindah lokasi.", 700, 'letter-spacing="-2"')}
  ${c(712, 30, SUB, "Tanggal dan waktu tetap.", 500)}
  ${c(754, 30, SUB, "GOR Ciracas tidak lagi digunakan.", 500)}
  ${locationCard(830)}
  ${c(1560, 28, TXT, "Nantikan info lokasi baru: Kamis, 10 Desember,", 700)}
  ${c(1600, 28, TXT, "pukul 20.00 WIB.", 700)}
  ${c(1648, 24, SUB, "Bagikan info ini ke anggota klubmu.", 500)}
</svg>`;

for (const [name, svg] of [["feed-perubahan-lokasi", feed], ["story-perubahan-lokasi", story]] as const) {
  const file = `${OUT}/${name}.png`;
  await sharp(Buffer.from(svg), { density: 144 }).resize(W).png({ palette: true, quality: 92, effort: 10, dither: 1, compressionLevel: 9 }).toFile(file);
  console.log(file.padEnd(52), `${Math.round(statSync(file).size / 1024)} KB`);
}

writeFileSync(`${OUT}/caption.md`, `📢 PERUBAHAN LOKASI – PRA SELEKSI I

Yth. seluruh klub dan peserta Pra Seleksi I – Road to FORNAS IX 2027,

Lokasi kegiatan berpindah. Tanggal dan waktu tetap.

❌ GOR Ciracas, Jakarta Timur tidak lagi digunakan
📍 Lokasi baru akan diumumkan pada ${UMUM.hari} pukul ${UMUM.jam} melalui akun resmi FONI DKI Jakarta dan Pengcab di wilayahmu.

📅 ${WAKTU.tgl}
⏰ ${WAKTU.jam}

📄 Surat Edaran Resmi akan kami sampaikan setelah Surat Resmi dari KORMI kami terima. Surat KORMI tersebut akan disertakan sebagai lampiran.

Mohon maaf atas perubahan ini. Bantu sebarkan informasi ini ke anggota klubmu agar tidak ada yang datang ke lokasi lama.

Sampai jumpa di garis start! 🧭

#FONIDKIJakarta #Orienteering #PraSeleksi #RoadToFORNAS2027 #FORNASIX
`);
console.log(`${OUT}/caption.md`);

// ---------- Poster B5 pengumuman (PDF vektor, ukuran kecil) ----------
// Gaya lembar pengumuman organisasi: rata kiri, garis tipis. Kanvas 1240×1761 (rasio B5) → PDF 176×250 mm.
{
  const PW = 1240, PH = 1761, L = 84, RX = PW - 84, PAPER = "#f7f6f2", INK = "#1f2033", MUTED = "#5f6170", RULE = "#d9d7cf";
  const tx = (x: number, y: number, size: number, fill: string, s: string, weight = 400, extra = "") => t(x, y, size, fill, s, weight, extra);
  const lines = (x: number, y: number, size: number, lh: number, fill: string, ls: string[], weight = 400) => ls.map((s, i) => tx(x, y + i * lh, size, fill, s, weight)).join("");
  const rule = (y: number, col = RULE) => `<rect x="${L}" y="${y}" width="${RX - L}" height="1.5" fill="${col}"/>`;
  const label = (x: number, y: number, s: string, col = MUTED) => tx(x, y, 15, col, s.toUpperCase(), 700, 'letter-spacing="1.8"');

  const oldW = 206; // lebar perkiraan "GOR Ciracas" 34px bold
  const rows: [string, string][] = [["Hari, tanggal", WAKTU.tgl], ["Waktu", WAKTU.jam], ["Jenis lomba", "Labyrinth-O"], ["Ketentuan lomba", "Tidak berubah"]];
  const CPS: [string, string, string][] = [["Jakarta Barat", "Alif", "0851 6126 5742"], ["Jakarta Selatan", "Ranu", "0895 1740 7358"], ["Jakarta Timur", "Feri", "0812 8365 1917"], ["Jakarta Pusat", "Yohanes", "0878 8949 1658"]];
  const cpW = (RX - L) / 4;

  const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="176mm" height="250mm" viewBox="0 0 ${PW} ${PH}">
    <rect width="${PW}" height="${PH}" fill="${PAPER}"/>
    <rect width="${PW}" height="10" fill="${NAVY}"/><rect x="${L}" width="120" height="10" fill="${ORANGE}"/>
    ${logoRow(PW / 2, 52, 60, 52)}
    ${rule(168)}

    ${label(L, 222, "Pengumuman", EYE)}
    ${lines(L, 296, 64, 74, INK, ["Perubahan lokasi", "Pra Seleksi I."], 700)}
    ${tx(L, 420, 23, MUTED, "Road to FORNAS IX 2027 · Labyrinth-O", 500)}
    ${lines(L, 486, 22, 33, INK, [
      "Kepada seluruh klub/komunitas dan peserta Pra Seleksi I, kami informasikan bahwa",
      "lokasi kegiatan berpindah. Lokasi baru akan diumumkan pada Kamis, 10 Desember 2026",
      "pukul 20.00 WIB. Hari, tanggal, waktu, dan ketentuan lomba tetap.",
    ])}

    <rect x="${L}" y="600" width="410" height="290" rx="18" fill="none" stroke="${RULE}" stroke-width="2"/>
    ${label(L + 36, 650, "Sebelumnya")}
    ${tx(L + 36, 708, 34, "#9a99a3", LAMA.tempat, 700)}
    <rect x="${L + 34}" y="696" width="${oldW + 4}" height="3.5" rx="1.75" fill="#c5221f"/>
    ${tx(L + 36, 746, 21, "#9a99a3", "Jl. Raya Bogor, Ciracas,", 400)}
    ${tx(L + 36, 776, 21, "#9a99a3", "Jakarta Timur", 400)}
    ${tx(L + 36, 850, 17, "#c5221f", "Tidak lagi digunakan", 700)}
    <g fill="none" stroke="${ORANGE}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M${L + 428} 745 H${L + 468} M${L + 454} 731 L${L + 468} 745 L${L + 454} 759"/></g>
    <rect x="${L + 486}" y="600" width="${RX - L - 486}" height="290" rx="18" fill="${NAVY}"/>
    ${label(L + 522, 650, "Lokasi baru", ORANGE)}
    ${lines(L + 522, 702, 34, 42, "#fff", ["Diumumkan Kamis,", "10 Desember 2026,"], 700)}
    ${tx(L + 522, 786, 34, ORANGE, "pukul 20.00 WIB", 700)}
    ${lines(L + 522, 830, 19, 27, "#d4d6ee", ["Melalui akun resmi FONI DKI Jakarta", "dan Pengcab di wilayahmu."])}

    ${rule(934)}
    ${rows.map(([k, v], i) => {
      const y = 984 + i * 54;
      return `${tx(L, y, 20, MUTED, k, 500)}${tx(L + 260, y, 23, INK, v, 700)}${i < rows.length - 1 ? `<rect x="${L}" y="${y + 20}" width="${RX - L}" height="1" fill="${RULE}" opacity="0.7"/>` : ""}`;
    }).join("")}

    <rect x="${L}" y="1196" width="${RX - L}" height="178" rx="18" fill="#fff4e0"/>
    <rect x="${L}" y="1196" width="8" height="178" rx="4" fill="${ORANGE}"/>
    <g transform="translate(${L + 40} 1228)" fill="none" stroke="${EYE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 H24 L34 12 V38 H6 Z M24 2 V12 H34 M12 20 H28 M12 27 H28"/></g>
    ${tx(L + 96, 1254, 25, INK, "Surat Edaran Resmi menyusul", 700)}
    ${lines(L + 96, 1294, 20, 30, INK, [
      "Surat Edaran Resmi akan kami sampaikan setelah Surat Resmi dari KORMI",
      "kami terima. Surat KORMI tersebut akan disertakan sebagai lampiran.",
      "Poster ini merupakan pemberitahuan awal.",
    ])}

    ${label(L, 1432, "Informasi lebih lanjut: Contact Person Pengcab FONI")}
    ${CPS.map(([wil, nama, hp], i) => {
      const x = L + i * cpW;
      return `${tx(x, 1474, 19, INK, wil, 700)}${tx(x, 1502, 19, NAVY, hp, 600)}${tx(x, 1528, 16, MUTED, nama, 400)}`;
    }).join("")}

    ${rule(1580)}
    ${tx(L, 1630, 19, MUTED, "Jakarta, 9 Desember 2026", 400)}
    ${tx(L, 1664, 21, INK, "Bidang Organisasi & Bidang Kompetisi", 700)}
    ${tx(L, 1692, 19, MUTED, "FONI Pengprov DKI Jakarta", 400)}
    ${tx(RX, 1692, 17, MUTED, "fonijakarta.web.id", 500, 'text-anchor="end"')}
    ${tx(RX, 1664, 17, MUTED, "Mohon maaf atas perubahan ini.", 400, 'text-anchor="end"')}
  </svg>`;
  const svgFile = `${OUT}/.poster.svg`, raw = `${OUT}/.poster-raw.pdf`, pdfFile = `${OUT}/poster-perubahan-lokasi-b5.pdf`;
  writeFileSync(svgFile, poster);
  const { execFileSync } = await import("node:child_process");
  const { rmSync } = await import("node:fs");
  execFileSync("cairosvg", [svgFile, "-o", raw]);
  execFileSync("gs", ["-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.6", "-dPDFSETTINGS=/printer",
    "-dDetectDuplicateImages=true", "-dCompressFonts=true", "-dSubsetFonts=true", `-sOutputFile=${pdfFile}`, raw]);
  rmSync(raw); rmSync(svgFile);
  console.log(pdfFile.padEnd(52), `${Math.round(statSync(pdfFile).size / 1024)} KB`);
}
