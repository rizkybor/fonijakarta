/**
 * Laporan Kegiatan + Dokumentasi: Pra Seleksi I Road to FORNAS IX 2027 (13 Desember 2026).
 * Sumber isi: draf "Laporan Kegiatan Pra Seleksi I FORNAS IX - FONI DKI Jakarta.docx" (hasil resmi SiTiming, final)
 * dan bahan berita assets/promo/rekap-praseleksi/berita.md.
 *
 * Output (di-ignore git, berisi foto wajah atlet): assets/promo/rekap-praseleksi/laporan/
 * Jalankan:
 *   PW=<path playwright-core> BIN=<path chrome-headless-shell> npx -y tsx scripts/laporan-praseleksi.mts
 * Foto dikompres (lebar ±900 px, JPEG q60) & logo dirasterkan kecil agar PDF berukuran kecil.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "assets/promo/rekap-praseleksi/laporan");
const PHOTO_DIR = path.join(ROOT, "assets/promo/rekap-praseleksi/foto/src");
const NAME = "Laporan-Kegiatan-Pra-Seleksi-I-Road-to-FORNAS-IX-2027";
fs.mkdirSync(OUT_DIR, { recursive: true });

const NAVY = "#080859", ORANGE = "#E07B12";

// ---------- Aset (dikompres) ----------
const jpg = async (id: string, w: number, h: number, q = 60, pos: string = "attention") =>
  "data:image/jpeg;base64," + (await sharp(path.join(PHOTO_DIR, `${id}.jpg`)).rotate().resize(w, h, { fit: "cover", position: pos }).jpeg({ quality: q, mozjpeg: true, progressive: true }).toBuffer()).toString("base64");
const logo = async (file: string, h = 140) => {
  const src = path.isAbsolute(file) ? file : path.join(ROOT, "public/logo", file);
  const img = file.endsWith(".svg") ? sharp(src, { density: 300 }) : sharp(src);
  const buf = await img.trim().resize({ height: h, withoutEnlargement: false }).png({ palette: true, quality: 85, compressionLevel: 9 }).toBuffer();
  return "data:image/png;base64," + buf.toString("base64");
};

// TTD (privat, di folder output yang di-ignore git): blok berisi tanda tangan + nama + jabatan.
// Skala sama untuk kedua gambar (mm per piksel sumber) agar ukuran teks nama/jabatan setara.
const TTD_MM_PER_PX = 0.118;
const ttd = async (file: string) => {
  const { data, info } = await sharp(path.join(OUT_DIR, "ttd", file)).trim({ threshold: 20 }).png({ palette: true, colours: 64, compressionLevel: 9 }).toBuffer({ resolveWithObject: true });
  return { src: "data:image/png;base64," + data.toString("base64"), h: `${(info.height * TTD_MM_PER_PX).toFixed(1)}mm` };
};
const TTD = { ketua: await ttd("ketua-umum.png"), sekum: await ttd("sekretaris-umum.png") };

const L = {
  foni: await logo("logofonidki.png", 220),
  kormi: await logo("supported-logo-kormi.svg"),
  kormiDki: await logo(path.join(OUT_DIR, "logo-kormi-dki.jpg")), // dari Google Images (447 px), disimpan lokal
  dki: await logo("supported-logo-dki.svg"),
  dispora: await logo("supported-logo-dispora.svg"),
  jb: await logo("pengcab/jakarta-barat.png"), js: await logo("pengcab/jakarta-selatan.png"),
  jt: await logo("pengcab/jakarta-timur.png"), jp: await logo("pengcab/jakarta-pusat.png"),
};

// ---------- Data ----------
const CLUB: Record<string, string> = {
  "Non Klub": "Non-klub", "TIM ORI": "Tim Orienteering STAPALA", STAPALA: "Tim Orienteering STAPALA", TIGMAPA: "Tigmapala",
  NUSAPAL: "Nusapala IBN", BALUKUW: "Balukuwana PoliMedia",
};
const club = (c: string) => CLUB[c] ?? c;
const titleCase = (s: string) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());

type Row = [pos: string, bib: string, nama: string, klub: string, waktu: string, selisih: string];
type Kelas = { code: string; len: string; start: number; finish: number; mp: number; dnf: number; rows: Row[] };
const R = (s: string): Row[] => s.trim().split("\n").map((l) => { const [p, b, n, k, w, d = ""] = l.split("|").map((x) => x.trim()); return [p, b, titleCase(n), club(k), w, d]; });

const KELAS: Kelas[] = [
  { code: "M18", len: "1,55 km", start: 28, finish: 14, mp: 11, dnf: 3, rows: R(`
1|14|Mohamad Azriel Aliansyah|TEPEPA|5:31
2|4|Albert Septian Saputra|Jayakarta Orienteering|5:44|+0:13
3|7|Anugrah Ramadhan Priyadi|TEPEPA|6:52|+1:21
4|13|Lars Fuehrer Mikail Kottier Prawoto|Jayakarta Orienteering|7:33|+2:02
5|10|Dimas Sheva Hardiansyah|HPPA 22|7:44|+2:13
6|11|Hafidh Fadhil Al'ihsan|Gappala 17|7:51|+2:20
7|85|Abigail Raffsanjany|Sispala Camp 57|7:53|+2:22
8|5|Aldi Kosim|Wanaprasta 90|8:02|+2:31
9|26|Tama Galih Fadhil Imtinan|Veteran Orienteering Club|8:35|+3:04
10|3|Ahmad Haidar Mubarok|SISGAHANA 70|9:45|+4:14
11|2|Ahmad Alimil Alam|TEPEPA|10:24|+4:53
12|97|Rizky Ari Pratama|Sispala Camp 57|11:48|+6:17
13|95|Ridho Hafiz Ramadhan|Sispala Camp 57|12:52|+7:21
14|6|Aldiansyah Restu Pratama|SISGAHANA 70|24:43|+19:12
MP|24|Sabil Aditya|SISGAHANA 70|w1
MP|8|Azka Adna Ridynanta|SISGAHANA 70|m1 w4 m7
MP|19|Raditya Dzaki Chorini|SISGAHANA 70|w4
MP|12|Hafiz Saban|HPPA 22|m1 m7
MP|25|Shandy Andhara Pratama|SAPALA|m1 m7
MP|17|Muhammad Hadid|SAPALA|w4
MP|22|Randifta Aditya Ramadhan|HPPA 22|m10
MP|15|Muhammad Fadhil Ardirafif|Veteran Orienteering Club|m3
MP|16|Muhammad Fiqry Armansyah|Wanaprasta 90|m1 w4
MP|21|Raffabyan Putra Pratama|SISGAHANA 70|w1
MP|1|Ahmad Al Faris|SISGAHANA 70|m6
DNF|99|Sultan Raziq Rahmatullah|Sispala Camp 57|–
DNF|23|Rizki Fhadillah|SAPALA|–
DNF|89|Hafidz Fadhlurrohhman|IMAPALA|–`) },
  { code: "M20", len: "1,64 km", start: 1, finish: 1, mp: 0, dnf: 0, rows: R(`
1|35|Zaidan Syafiq Khairullah|Veteran Orienteering Club|12:58`) },
  { code: "M21", len: "1,78 km", start: 8, finish: 6, mp: 0, dnf: 2, rows: R(`
1|41|Muhamad Randi|Jayakarta Orienteering|7:23
2|39|Hardy Dwi Saputra|Non Klub|8:24|+1:01
3|46|Wigananda Pramudhita|Non Klub|8:27|+1:04
4|43|Muhammad Fawwaz Aqil Fadlia|TIM ORI|8:37|+1:14
5|42|Muhammad Farhan Hakim|Veteran Orienteering Club|9:25|+2:02
6|45|Tony R Yoisangaji|TIM ORI|11:33|+4:10
DNF|101|Jettison Rago Lendu|STAPALA|–
DNF|40|M Rafli Putra Iqbal|Veteran Orienteering Club|–`) },
  { code: "W18", len: "1,55 km", start: 20, finish: 6, mp: 10, dnf: 4, rows: R(`
1|66|Zaskia Lathifah|Veteran Orienteering Club|8:36
2|52|Citra Laysha Ramadhani|TIGMAPA|10:39|+2:03
3|56|Keyla Fairuz Mazidah|Wanaprasta 90|11:07|+2:31
4|55|Hanina Zahirah|SAPALA|17:48|+9:12
5|63|Sharira Rania|SAPALA|18:58|+10:22
6|48|Almira Calista Diannindira|Veteran Orienteering Club|19:55|+11:19
MP|49|Alyka Ababil Ramadhan|HPPA 22|m7
MP|60|Omara Bilkisty|HPPA 22|m9-10 w13
MP|54|Dinda Sulistiawati|SAPALA|m7
MP|59|Nafisah Rihadatul Aisy|SAPALA|m2-3
MP|102|Najwa Salsabila Putri D|SPALIX|m7-8
MP|103|Shaila Satirah Syandrani|SPALIX|m5
MP|57|Khaira Olivia Apryendra|TIGMAPA|w4
MP|64|Syahrani Aulia Nabila|SISGAHANA 70|w4
MP|51|Caroline Syafiyah Rahmadhani|TIGMAPA|m5
MP|015|Zahwa Aqillah|SIPALIX|m7-8 w12
DNF|61|Putri Adelia Callysta|TIGMAPA|–
DNF|58|Nabiilah Maulida Putri Gunawan|TIGMAPA|–
DNF|53|Dhea Andini Setiawan|HPPA 22|–
DNF|65|Yasmin Nurzahra|Wanaprasta 90|–`) },
  { code: "W20", len: "1,64 km", start: 8, finish: 5, mp: 2, dnf: 1, rows: R(`
1|69|Diana Bunga Herlianti|NUSAPAL|10:50
2|68|Ardhita Endang Prastika|BALUKUW|13:25|+2:35
3|76|Tastaqbilina Nur Islami|TIM ORI|13:34|+2:44
4|74|Salsabilla Junita|Veteran Orienteering Club|13:43|+2:53
5|67|Amanda Zahratun Nabila|NUSAPAL|25:29|+14:39
MP|72|Rafi Muizz Azzahra|EKA CIT|m14
MP|75|Sulis Triyani|Veteran Orienteering Club|m15
DNF|70|Djulva Aulia Anggreani|EKA CIT|–`) },
  { code: "W21", len: "1,78 km", start: 3, finish: 2, mp: 0, dnf: 1, rows: R(`
1|79|Caroline Roberth|Jayakarta Orienteering|9:28
2|104|Azkia Fajrin Fauzia|STAPALA|13:07|+3:39
DNF|81|Farah Gita Savitri|NUSAPAL|–`) },
];
const TOT = KELAS.reduce((a, k) => ({ start: a.start + k.start, finish: a.finish + k.finish, mp: a.mp + k.mp, dnf: a.dnf + k.dnf }), { start: 0, finish: 0, mp: 0, dnf: 0 });
const CLUBS = new Set(KELAS.flatMap((k) => k.rows.map((r) => r[3])).filter((c) => c !== "Non-klub")).size;
if (TOT.start !== 68 || TOT.finish !== 34 || CLUBS !== 17) throw new Error(`Rekap tidak cocok: ${JSON.stringify(TOT)} klub=${CLUBS}`);
for (const k of KELAS) if (k.rows.length !== k.start || k.rows.filter((r) => /^\d+$/.test(r[0])).length !== k.finish) throw new Error(`Kelas ${k.code} tidak cocok`);

// ---------- Susunan acara (tab "Salinan dari Rundown", Google Sheets panitia) ----------
const RUNDOWN: [waktu: string, kegiatan: string, uraian: string][] = [
  ["05.00–05.30", "Kedatangan dan briefing panitia", "Absensi panitia, pembagian pos, pengecekan perlengkapan, sound system, dan konsumsi."],
  ["05.30–06.00", "Setting area Labyrinth-O", "Pemasangan lintasan, kontrol, area start dan finis, serta meja registrasi."],
  ["06.00–06.30", "Registrasi ulang peserta", "Pengecekan klub terdaftar, pengambilan nomor dada dan kartu kontrol, pengisian absensi."],
  ["06.30–06.45", "Pembukaan", "Pembukaan oleh MC, doa, dan sambutan Ketua FONI Pengprov DKI Jakarta."],
  ["06.45–07.00", "Technical briefing dan pemanasan", "Aturan Labyrinth-O, pembagian kelas, sistem start dan punching, penalti, dilanjutkan pemanasan bersama."],
  ["07.30–09.00", "Lomba Labyrinth-O", "Start bergelombang per kelas sesuai start list; peserta yang telah finis menunggu di area istirahat."],
  ["09.00–09.30", "Istirahat dan rekap hasil", "Makan bersama peserta; panitia dan juri merekap waktu serta penalti per kelas."],
  ["09.30–09.45", "Pengumuman hasil dan penyerahan sertifikat", "Pengumuman peringkat serta sertifikat juara 1, 2, dan 3 setiap kelas, dilanjutkan foto juara."],
  ["09.45–09.50", "Pengantar organisasi FONI DKI Jakarta", "Struktur Pengprov dan Pengcab serta alur pendaftaran klub."],
  ["09.50–10.14", "Perkenalan Pengcab FONI", "Perkenalan Pengcab Jakarta Barat, Jakarta Selatan, Jakarta Timur, dan Jakarta Pusat: profil pengurus, program, klub di wilayah, dan cara bergabung."],
  ["10.14–10.20", "Tanya jawab dan pendataan klub", "Tanya jawab serta pendataan klub dan komunitas yang belum terdaftar."],
  ["10.20–10.30", "Penutupan dan foto bersama", "Ucapan terima kasih, informasi tahap seleksi berikutnya, foto bersama peserta dan pengurus."],
  ["10.30–11.00", "Pasca acara", "Pembongkaran lintasan, kebersihan lokasi, dan evaluasi singkat panitia."],
];

// ---------- Foto dokumentasi ----------
const DOC: [id: string, cap: string][] = [
  ["6720", "Registrasi ulang peserta dan pengambilan perlengkapan lomba."],
  ["6729", "Peserta berkumpul di area start sebelum acara pembukaan."],
  ["6869", "Pembukaan dan technical briefing oleh panitia."],
  ["7095", "Arena Labyrinth-O di lapangan Universitas Budi Luhur."],
  ["6792", "Atlet mencatat kontrol pada lintasan Labyrinth-O."],
  ["6811", "Pencatatan kontrol secara elektronik (SPORTident)."],
  ["6810", "Atlet putra dan putri berpacu di lorong labirin."],
  ["6831", "Membaca peta sambil bergerak menuju kontrol berikutnya."],
  ["6835", "Atlet putri melaju di dalam labirin."],
  ["6777", "Kontrol di area taman kampus."],
  ["6765", "Atlet berlari pada bagian lintasan di jalan kampus."],
  ["6806", "Atlet menyelesaikan kontrol menjelang finis."],
  ["6841", "Suasana peserta setelah menyelesaikan lintasan."],
  ["6948", "Perkenalan Pengurus Cabang FONI per wilayah."],
  ["6911", "Penyerahan sertifikat juara kelas putra."],
  ["6921", "Penyerahan sertifikat juara kelas putri."],
  ["6927", "Para juara bersama sertifikat penghargaan."],
  ["7133", "Foto bersama peserta, pelatih, dan panitia."],
];
const docImgs = await Promise.all(DOC.map(([id]) => jpg(id, 780, 555, 55, "centre")));
const coverImg = await jpg("7133", 1300, 780, 58, "centre");

// ---------- HTML ----------
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const CSS = `
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: "Avenir Next","Helvetica Neue",Arial,sans-serif; color: #1c2133; font-size: 10.3pt; line-height: 1.5; }
.page { position: relative; }
h1,h2,h3 { color: ${NAVY}; margin: 0; }
h2 { font-family: "DIN Condensed","Avenir Next Condensed",sans-serif; font-size: 17pt; letter-spacing: .4pt; text-transform: uppercase; margin: 6mm 0 2.5mm; border-bottom: 1.2pt solid ${ORANGE}; padding-bottom: 1mm; break-after: avoid; }
h3 { font-size: 10.8pt; margin: 4mm 0 1.5mm; break-after: avoid; }
p { margin: 0 0 2.2mm; text-align: justify; }
ol, ul { margin: 0 0 2.5mm; padding-left: 6mm; } li { margin-bottom: 1.2mm; }
table { border-collapse: collapse; width: 100%; font-size: 9.2pt; margin: 1.5mm 0 2mm; }
th { background: ${NAVY}; color: #fff; font-weight: 600; text-align: left; padding: 1.6mm 2mm; }
td { padding: 1.3mm 2mm; border-bottom: .4pt solid #d6d9e3; vertical-align: top; }
tr { break-inside: avoid; } thead { display: table-header-group; }
td.n, th.n { text-align: center; } tr.tot td { font-weight: 700; background: #f1f2f7; }
.cap { font-size: 8.6pt; color: #5b6275; margin: .5mm 0 3mm; }
.kv td { border: 0; padding: .6mm 2mm .6mm 0; } .kv td:first-child { width: 32mm; } .kv td:nth-child(2) { width: 4mm; }
/* Kop */
.kop { display: flex; align-items: center; gap: 5mm; border-bottom: 2.2pt solid ${NAVY}; padding-bottom: 3mm; margin-bottom: .8mm; }
.kop img { height: 21mm; }
.kop .t1 { font-weight: 700; color: ${NAVY}; font-size: 12.6pt; letter-spacing: .3pt; }
.kop .t2 { font-weight: 700; color: ${NAVY}; font-size: 11pt; }
.kop .t3 { font-size: 8.4pt; color: #4a5064; line-height: 1.35; margin-top: .8mm; }
.kop2 { border-bottom: .8pt solid ${ORANGE}; margin-bottom: 6mm; }
.judul { text-align: center; margin: 2mm 0 4mm; }
.judul .a { font-weight: 700; font-size: 13pt; color: ${NAVY}; letter-spacing: .5pt; }
.judul .b { font-weight: 700; font-size: 11pt; color: ${NAVY}; }
.judul .c { font-size: 9.5pt; margin-top: 1mm; }
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin: 2mm 0 3mm; }
.stats div { border: .6pt solid #d6d9e3; border-top: 2pt solid ${ORANGE}; padding: 2.2mm 3mm; }
.stats b { display: block; font-family: "DIN Condensed",sans-serif; font-size: 22pt; line-height: 1; color: ${NAVY}; }
.stats span { font-size: 8.4pt; color: #5b6275; }
.ttd { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; margin-top: 5mm; text-align: center; break-inside: avoid; }
.ttd .sp { height: 19mm; }
.ttd .sig { display: block; margin: 0 auto; max-width: 80mm; object-fit: contain; }
.logos { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6mm 8mm; }
.logos img { height: 13mm; max-width: 34mm; object-fit: contain; }
.logos.sm img { height: 10.5mm; }
.endlogos .logos img { height: 10.5mm; } .endlogos .logos.sm img { height: 8.5mm; } .endlogos .lbl { margin-top: 3mm !important; margin-bottom: 1.8mm; }
.lbl { font-size: 7.8pt; letter-spacing: 1.4pt; text-transform: uppercase; color: #6b7286; text-align: center; margin-bottom: 2.5mm; }
.rd td { font-size: 8.3pt; padding: .9mm 1.8mm; line-height: 1.35; } .rd th { padding: 1.2mm 1.8mm; font-size: 8.5pt; } .rd td:first-child { white-space: nowrap; width: 21mm; } .rd td:nth-child(2) { width: 55mm; }
.res td { padding: .9mm 1.6mm; font-size: 8.4pt; } .res th { padding: 1.2mm 1.6mm; font-size: 8.4pt; }
.res tr.out td { color: #6b7286; }
.res td:nth-child(1), .res td:nth-child(2), .res td:nth-child(5), .res td:nth-child(6), .res th:nth-child(1), .res th:nth-child(2), .res th:nth-child(5), .res th:nth-child(6) { text-align: center; white-space: nowrap; }
.kh { display: flex; justify-content: space-between; align-items: baseline; margin: 4mm 0 1mm; break-after: avoid; }
.kh b { color: ${NAVY}; font-size: 10.5pt; } .kh span { font-size: 8.4pt; color: #5b6275; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4.5mm 5mm; }
.grid figure { margin: 0; break-inside: avoid; }
.grid img { width: 100%; aspect-ratio: 780 / 555; object-fit: cover; display: block; border-radius: 1.2mm; }
.grid figcaption { font-size: 8.4pt; color: #4a5064; margin-top: 1.2mm; line-height: 1.35; }
.grid figcaption b { color: ${NAVY}; }
.break { break-before: page; }
/* Sampul */
.cover { width: 210mm; height: 297mm; position: relative; overflow: hidden; display: flex; flex-direction: column; }
.cover .top { padding: 20mm 20mm 0; display: flex; align-items: center; gap: 5mm; }
.cover .top img { height: 24mm; }
.cover .top .o { font-weight: 700; color: ${NAVY}; font-size: 11.5pt; line-height: 1.3; }
.cover .eyebrow { margin: 22mm 20mm 0; font-family: "DIN Condensed",sans-serif; color: ${ORANGE}; letter-spacing: 3pt; font-size: 15pt; text-transform: uppercase; }
.cover h1 { margin: 2mm 20mm 0; font-family: "DIN Condensed",sans-serif; font-size: 50pt; line-height: .92; text-transform: uppercase; color: ${NAVY}; }
.cover h1 em { font-style: normal; color: ${ORANGE}; }
.cover .sub { margin: 5mm 20mm 0; font-size: 11pt; color: #3a4054; line-height: 1.55; }
.cover .rule { margin: 6mm 20mm 0; width: 22mm; height: 1.6mm; background: ${ORANGE}; }
.cover .ph { margin: 9mm 0 0; height: 96mm; background-size: cover; background-position: center; }
.cover .foot { margin-top: auto; padding: 7mm 20mm 13mm; }
`;

const kop = `<div class="kop"><img src="${L.foni}"/><div>
  <div class="t1">FEDERASI ORIENTEERING NASIONAL INDONESIA</div>
  <div class="t2">PENGURUS PROVINSI DKI JAKARTA</div>
  <div class="t3">Sekretariat: GOR Cendrawasih, Cengkareng, Jakarta Barat<br/>Email: fonijakarta@gmail.com · Instagram: @foni_jakarta · www.fonijakarta.web.id</div>
</div></div><div class="kop2"></div>`;

const supportLogos = (cls = "") => `<div class="lbl">Didukung oleh</div><div class="logos ${cls}">
  <img src="${L.dki}"/><img src="${L.dispora}"/><img src="${L.kormi}"/><img src="${L.kormiDki}"/></div>`;
const pengcabLogos = `<div class="lbl" style="margin-top:5mm">Pengurus Cabang FONI</div><div class="logos sm">
  <img src="${L.jb}"/><img src="${L.js}"/><img src="${L.jt}"/><img src="${L.jp}"/></div>`;

const cover = `<!doctype html><html><head><meta charset="utf-8"/><style>@page { size: A4; margin: 0; } ${CSS}</style></head><body><div class="cover">
  <div class="top"><img src="${L.foni}"/></div>
  <div class="eyebrow">Laporan Kegiatan &amp; Dokumentasi</div>
  <h1>Pra Seleksi I<br/><em>Road to FORNAS IX 2027</em></h1>
  <div class="rule"></div>
  <div class="sub">Minggu, 13 Desember 2026 · Universitas Budi Luhur, Jakarta Selatan<br/>Format Labyrinth-O Mix · ${TOT.start} atlet · ${CLUBS} klub · ${KELAS.length} kelas</div>
  <div class="ph" style="background-image:url('${coverImg}')"></div>
  <div class="foot">${supportLogos()}</div>
</div></body></html>`;

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
const podium = KELAS.map((k) => {
  const top = [0, 1, 2].map((i) => k.rows[i] && /^\d+$/.test(k.rows[i][0]) ? `${esc(k.rows[i][2])}<br/><span class="cap">${esc(k.rows[i][3])} · ${k.rows[i][4]}</span>` : "–");
  return `<tr><td><b>${k.code}</b></td><td>${top.join("</td><td>")}</td></tr>`;
}).join("");

const resultTables = KELAS.map((k) => `<div style="${k.rows.length <= 12 ? "break-inside:avoid" : ""}">
  <div class="kh"><b>Kelas ${k.code}</b><span>Lintasan ${k.len} · ${k.start} start · ${k.finish} finis</span></div>
  <table class="res"><thead><tr><th>Pos</th><th>BIB</th><th>Nama Atlet</th><th>Klub</th><th>Waktu</th><th>Selisih</th></tr></thead><tbody>
  ${k.rows.map((r) => `<tr class="${/^\d+$/.test(r[0]) ? "" : "out"}"><td>${r[0]}</td><td>${r[1]}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join("")}
  </tbody></table></div>`).join("");

const docs = DOC.map(([id, cap], i) => `<figure><img src="${docImgs[i]}"/><figcaption><b>Foto ${i + 1}.</b> ${esc(cap)} <span style="color:#9aa0b0">(IMG_${id})</span></figcaption></figure>`);
const docPages: string[] = [];
for (let i = 0; i < docs.length; i += 6) docPages.push(`<div class="grid">${docs.slice(i, i + 6).join("")}</div>`);

const body = `<!doctype html><html><head><meta charset="utf-8"/><style>${CSS}</style></head><body><div class="page">
${kop}
<div class="judul"><div class="a">LAPORAN KEGIATAN</div><div class="b">PRA SELEKSI I ROAD TO FORNAS IX 2027 SULAWESI TENGAH</div><div class="c">Nomor: 029/B/KEG-FORNASIX/FONI-DKI/XII/2026</div></div>

<h2>I. Pendahuluan</h2>
<h3>A. Latar Belakang</h3>
<p>Dalam rangka mempersiapkan kontingen DKI Jakarta pada Festival Olahraga Rekreasi Nasional (FORNAS) IX Tahun 2027 di Provinsi Sulawesi Tengah, Pengurus Provinsi Federasi Orienteering Nasional Indonesia (FONI) DKI Jakarta menyelenggarakan rangkaian seleksi atlet orienteering. Pra Seleksi I merupakan tahap awal dari rangkaian tersebut dan diikuti oleh klub serta komunitas orienteering yang terdaftar di FONI DKI Jakarta.</p>
<h3>B. Maksud dan Tujuan</h3>
<p>Kegiatan ini dimaksudkan sebagai sarana penjaringan awal atlet orienteering DKI Jakarta, dengan tujuan:</p>
<ol><li>memperoleh gambaran kemampuan atlet dari setiap klub dan komunitas;</li><li>menyusun pemeringkatan awal sebagai dasar seleksi tahap berikutnya; dan</li><li>menjadi bahan evaluasi pembinaan atlet di tingkat klub dan Pengurus Cabang.</li></ol>

<h2>II. Pelaksanaan Kegiatan</h2>
<h3>A. Waktu dan Tempat</h3>
<table class="kv"><tr><td>Hari, tanggal</td><td>:</td><td>Minggu, 13 Desember 2026</td></tr><tr><td>Waktu</td><td>:</td><td>Pukul 06.00 WIB s.d. selesai</td></tr><tr><td>Tempat</td><td>:</td><td>Universitas Budi Luhur, Jl. Ciledug Raya, Petukangan Utara, Pesanggrahan, Jakarta Selatan 12260</td></tr></table>
<p>Lokasi kegiatan semula direncanakan di GOR Ciracas, kemudian dipindahkan ke Universitas Budi Luhur.</p>
<h3>B. Susunan Acara</h3>
<div class="cap" style="margin-bottom:1mm"><b>Tabel 1.</b> Susunan acara</div>
<table class="rd"><thead><tr><th style="white-space:nowrap">Waktu (WIB)</th><th>Kegiatan</th><th>Uraian</th></tr></thead><tbody>
${RUNDOWN.map(([w, k, u]) => `<tr><td>${w}</td><td><b>${k}</b></td><td>${u}</td></tr>`).join("")}
</tbody></table>
<h3>C. Format dan Kelas Lomba</h3>
<p>Perlombaan menggunakan format <b>Labyrinth-O Mix</b> dengan sistem pencatatan waktu elektronik SPORTident (SiTiming). Kelas yang dipertandingkan sebanyak 6 (enam) kelas, yaitu M18 dan W18 dengan panjang lintasan 1,55 km, M20 dan W20 dengan panjang lintasan 1,64 km, serta M21 dan W21 dengan panjang lintasan 1,78 km.</p>
<h3>D. Peserta</h3>
<p>Pendaftaran peserta dilakukan melalui Pengurus Cabang wilayah Jakarta Barat, Jakarta Selatan, Jakarta Timur, dan Jakarta Pusat. Jumlah atlet yang start sebanyak ${TOT.start} orang dari ${CLUBS} klub/komunitas serta peserta non-klub.</p>
<div class="stats"><div><b>${TOT.start}</b><span>atlet start</span></div><div><b>${CLUBS}</b><span>klub/komunitas</span></div><div><b>${KELAS.length}</b><span>kelas lomba</span></div><div><b>${TOT.finish}</b><span>atlet finis sah (${pct(TOT.finish, TOT.start)})</span></div></div>
<div class="cap" style="margin-bottom:1mm"><b>Tabel 2.</b> Rekapitulasi peserta per kelas</div>
<table><thead><tr><th>Kelas</th><th class="n">Panjang Lintasan</th><th class="n">Start</th><th class="n">Finis</th><th class="n">MP</th><th class="n">DNF</th><th class="n">Penyelesaian</th></tr></thead><tbody>
${KELAS.map((k) => `<tr><td><b>${k.code}</b></td><td class="n">${k.len}</td><td class="n">${k.start}</td><td class="n">${k.finish}</td><td class="n">${k.mp}</td><td class="n">${k.dnf}</td><td class="n">${pct(k.finish, k.start)}</td></tr>`).join("")}
<tr class="tot"><td>Jumlah</td><td></td><td class="n">${TOT.start}</td><td class="n">${TOT.finish}</td><td class="n">${TOT.mp}</td><td class="n">${TOT.dnf}</td><td class="n">${pct(TOT.finish, TOT.start)}</td></tr></tbody></table>
<div class="cap">MP = <i>mispunch</i> (kontrol terlewat atau salah); DNF = <i>Did Not Finish</i>.</div>

<h2>III. Hasil Kegiatan</h2>
<p>Dari ${TOT.start} atlet yang start, sebanyak ${TOT.finish} atlet (${pct(TOT.finish, TOT.start)}) menyelesaikan lintasan dengan hasil sah. Sebanyak ${TOT.mp} atlet dinyatakan MP dan ${TOT.dnf} atlet berstatus DNF. Hasil resmi dinyatakan final pada tanggal 13 Desember 2026 pukul 08.35 WIB. Peraih peringkat 1 sampai dengan 3 pada setiap kelas adalah sebagai berikut:</p>
<div class="cap" style="margin-bottom:1mm"><b>Tabel 3.</b> Peraih peringkat 1–3 per kelas</div>
<table><thead><tr><th style="width:13mm">Kelas</th><th>Juara I</th><th>Juara II</th><th>Juara III</th></tr></thead><tbody>${podium}</tbody></table>
<p>Selisih tertipis terjadi di kelas M18, yaitu 13 detik antara juara I dan II, serta di kelas M21 dengan selisih 3 detik antara juara II dan III. Jayakarta Orienteering menjadi klub dengan raihan podium terbanyak (2 juara I dan 1 juara II). Hasil lengkap seluruh kelas terdapat pada Lampiran 1.</p>

<h2>IV. Evaluasi dan Rekomendasi</h2>
<ol>
<li>Tingkat penyelesaian lintasan baru mencapai ${pct(TOT.finish, TOT.start)}. Sebagian besar atlet yang tidak finis (${TOT.mp} dari ${TOT.mp + TOT.dnf} atlet) dinyatakan MP, sehingga perlu diadakan klinik teknik dan briefing yang lebih rinci mengenai aturan Labyrinth-O Mix sebelum Pra Seleksi II.</li>
<li>Kelas W18 memiliki tingkat penyelesaian terendah, yaitu 6 dari 20 atlet (30%). Klub diharapkan memberikan pendampingan lebih bagi atlet putri kelompok junior.</li>
<li>Jumlah peserta antarkelas belum merata. Kelas M20 hanya diikuti 1 atlet dan kelas W21 diikuti 3 atlet, sehingga perlu sosialisasi lebih lanjut kepada klub atau peninjauan penggabungan kelas.</li>
<li>Kriteria kelulusan ke tahap seleksi berikutnya perlu diumumkan kepada klub sebelum Pra Seleksi II dilaksanakan.</li>
</ol>

<h2>V. Penutup</h2>
<p>Demikian laporan kegiatan Pra Seleksi I Road to FORNAS IX 2027 ini disusun sebagai bahan pertanggungjawaban dan evaluasi. Atas perhatian dan dukungan seluruh pihak, khususnya klub, komunitas, Pengurus Cabang, dan pihak Universitas Budi Luhur, kami sampaikan terima kasih.</p>
<div style="text-align:center;margin-top:5mm;break-after:avoid">Jakarta, 14 Desember 2026<br/><b>Pengurus Provinsi FONI DKI Jakarta</b></div>
<div class="ttd" style="margin-top:4mm;align-items:end">
  <div><img class="sig" style="height:${TTD.ketua.h}" src="${TTD.ketua.src}"/></div>
  <div><img class="sig" style="height:${TTD.sekum.h};margin-bottom:-2.3mm" src="${TTD.sekum.src}"/></div>
</div>
<div class="endlogos" style="margin-top:7mm;break-inside:avoid">${supportLogos()}${pengcabLogos}</div>

<div class="break"></div>
<h2 style="margin-top:0">Lampiran 1. Hasil Resmi</h2>
<p class="cap">Sumber: SiTiming (Sport Timing Indonesia), status final, 13 Desember 2026. Kode MP: m = kontrol terlewat, w = kontrol salah, diikuti nomor urut kontrol.</p>
${resultTables}

${docPages.map((g, i) => `<div class="break"></div><h2 style="margin-top:0">Lampiran 2. Dokumentasi Kegiatan${docPages.length > 1 ? ` (${i + 1}/${docPages.length})` : ""}</h2>${g}`).join("")}
</div></body></html>`;

// ---------- Render ----------
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.BIN, headless: true });
const render = async (html: string, file: string, footer: boolean) => {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  await page.pdf({
    path: file, format: "A4", printBackground: true,
    margin: footer ? { top: "15mm", bottom: "17mm", left: "20mm", right: "20mm" } : { top: "0", bottom: "0", left: "0", right: "0" },
    displayHeaderFooter: footer, headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font-size:7.5pt;color:#7a8094;font-family:Avenir Next,Arial;padding:0 20mm;display:flex;justify-content:space-between"><span>Laporan Kegiatan Pra Seleksi I · Road to FORNAS IX 2027 · FONI DKI Jakarta</span><span>Hal. <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
  });
  await page.close();
};
const tmpCover = path.join(OUT_DIR, ".cover.pdf"), tmpBody = path.join(OUT_DIR, ".body.pdf");
await render(cover, tmpCover, false);
await render(body, tmpBody, true);
await browser.close();

const out = await PDFDocument.create();
for (const f of [tmpCover, tmpBody]) {
  const src = await PDFDocument.load(fs.readFileSync(f));
  for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
  fs.unlinkSync(f);
}
out.setTitle("Laporan Kegiatan Pra Seleksi I Road to FORNAS IX 2027");
out.setAuthor("FONI Pengurus Provinsi DKI Jakarta");
const final = path.join(OUT_DIR, `${NAME}.pdf`);
fs.writeFileSync(final, await out.save({ useObjectStreams: true }));
console.log(`${final}: ${out.getPageCount()} halaman, ${(fs.statSync(final).size / 1024 / 1024).toFixed(2)} MB`);
