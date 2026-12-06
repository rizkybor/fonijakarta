/**
 * Bahan sosialisasi internal: Website & SISDAT FONI DKI Jakarta (PDF A4).
 * Isi panduan modul & FAQ diambil langsung dari src/lib/guide.ts agar selaras dengan menu Panduan di SISDAT.
 * Screenshot: assets/sosialisasi/_shots/*.png (diambil dari server lokal).
 * Keluaran: assets/sosialisasi/ (gitignored)
 * Jalankan: PW=/path/ke/node_modules/playwright-core BIN=/path/ke/chrome npx tsx scripts/sosialisasi-sisdat.mts
 */
import sharp from "sharp";
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { GUIDE, FAQ, ROLE_INTRO, type GuideSection } from "../src/lib/guide";

const OUT = "assets/sosialisasi";
const SHOTS = `${OUT}/_shots`;
mkdirSync(OUT, { recursive: true });
const CABANG = process.env.VARIANT === "cabang";
const KLUB = process.env.VARIANT === "klub";
const FILE = CABANG ? "Sosialisasi-SISDAT-Pengurus-Cabang-FONI-DKI-Jakarta" : KLUB ? "Sosialisasi-SISDAT-Pengurus-Klub-FONI-DKI-Jakarta" : "Sosialisasi-Website-dan-SISDAT-FONI-DKI-Jakarta";
const TAGLINE = "Satu Peta, Seribu Sinergi";
const SITE = "fonijakarta.web.id";
const SIGN = { chair: "Fauzi Umar, S.Ikom", secretary: "Rizky Ajie Kurniawan" };

const logo = `data:image/png;base64,${(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(600).png({ palette: true, quality: 90 }).toBuffer()).toString("base64")}`;
const shotCache = new Map<string, string | null>();
async function shot(name: string, w = 1280) {
  if (shotCache.has(name)) return shotCache.get(name)!;
  const f = `${SHOTS}/${name}.png`;
  const v = existsSync(f) ? `data:image/jpeg;base64,${(await sharp(f).resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 70, mozjpeg: true }).toBuffer()).toString("base64")}` : null;
  shotCache.set(name, v);
  return v;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let figNo = 0;
async function fig(name: string, caption: string, cls = "") {
  const src = await shot(name, cls.includes("mob") ? 800 : 1600);
  if (!src) return "";
  figNo++;
  return `<figure class="fig ${cls}"><img src="${src}"/><figcaption><b>Gambar ${figNo}.</b> ${caption}</figcaption></figure>`;
}
async function figPair(a: [string, string], b: [string, string]) {
  return `<div class="pair">${await fig(a[0], a[1])}${await fig(b[0], b[1])}</div>`;
}

/* ---------------- Peran ---------------- */
type Role = "superadmin" | "admin" | "cabang" | "klub";
const ROLES: Role[] = ["superadmin", "admin", "cabang", "klub"];
const ROLE_LABEL: Record<Role, string> = { superadmin: "Superadmin", admin: "Admin Provinsi", cabang: "Pengurus Cabang", klub: "Pengurus Klub" };
const roleChips = (s: GuideSection) => s.roles.map((r) => `<span class="chip chip-${r}">${ROLE_LABEL[r as Role]}</span>`).join("");

const G = Object.fromEntries(GUIDE.map((g) => [g.id, g])) as Record<string, GuideSection>;
const MODULE_SHOT: Record<string, [string, string]> = {
  dashboard: ["adm-dashboard", "Dashboard SISDAT: ringkasan angka, pengajuan yang menunggu, dan aksi cepat."],
  berita: ["adm-berita", "Menu Berita: daftar artikel dengan status terbit, kategori, dan tanggal."],
  events: ["adm-events", "Menu Events: jadwal kegiatan, kompetisi, dan workshop."],
  kalender: ["adm-kalender", "Menu Kalender kegiatan beserta pengaturan tampilannya."],
  peta: ["adm-peta", "Menu Galeri peta: daftar peta per wilayah dengan status Peta terbaru / Peta lama."],
  klub: ["adm-klub", "Menu Klub & atlet: status terdaftar dan status akun Pengurus Klub."],
  atlet: ["adm-atlet", "Menu Rekap atlet: angka ringkas, filter, dan unduhan kartu FIDI."],
  sdm: ["adm-sdm", "Menu Tenaga ahli (mapper, course planner, event adviser)."],
  persetujuan: ["adm-persetujuan", "Menu Persetujuan atlet: pengajuan perubahan dari akun klub."],
  pengajuan: ["adm-pengajuan", "Menu Pengajuan: pengajuan berjenjang beserta statusnya."],
  peran: ["adm-peran", "Menu Peran & hak akses: matriks hak per peran yang diatur superadmin."],
  notifikasi: ["adm-notifikasi", "Menu Notifikasi: pemberitahuan pengajuan dan keputusan."],
};

const CAB_SHOT: Record<string, [string, string]> = {
  klub: ["cab-klub", "Klub & atlet wilayah, lengkap dengan status akun Pengurus Klub dan tombol Ajukan akun."],
  atlet: ["cab-atlet", "Rekap atlet wilayah dengan angka ringkas dan filter."],
  sdm: ["cab-sdm", "Tenaga ahli wilayah, dengan tombol FIDI semua."],
  peta: ["cab-peta", "Galeri peta wilayah. Peta buatan Pengurus Provinsi bertanda Lihat (baca-saja)."],
  persetujuan: ["cab-persetujuan", "Persetujuan atlet: pengajuan dari klub di wilayah Anda."],
  pengajuan: ["cab-pengajuan", "Daftar pengajuan wilayah dan pengajuan Anda ke Pengurus Provinsi."],
  laporan: ["cab-laporan", "Daftar laporan Pengurus Cabang ke Pengurus Provinsi."],
  delegasi: ["cab-delegasi", "Delegasi: atlet dari wilayah Anda yang diberangkatkan (baca-saja)."],
};
const CAB_EXTRA: Record<string, [string, string][]> = {
  klub: [["cab-klub-new", "Form Tambah klub: wilayah terkunci otomatis ke wilayah Anda."], ["cab-klub-detail", "Halaman klub yang dibuat Pengurus Provinsi: tampil baca-saja dengan pemberitahuan di bagian atas."]],
  pengajuan: [["cab-pengajuan-new", "Form Buat pengajuan ke Pengurus Provinsi, dengan templat uraian dan lampiran."]],
  laporan: [["cab-laporan-new", "Form Buat laporan: ringkasan, angka ringkas, isi laporan, dan lampiran."]],
};

/** Screenshot akun Pengurus Klub (opsional: dipakai bila berkas _shots/klb-*.png tersedia). */
const KLB_SHOT: Record<string, [string, string]> = {
  "klub-saya": ["klb-klubsaya", "Menu Klub saya: data klub, daftar atlet, dan riwayat pengajuan."],
  atlet: ["klb-atlet", "Rekap atlet klub."],
  pengajuan: ["klb-pengajuan", "Daftar pengajuan klub ke Pengurus Cabang."],
  delegasi: ["klb-delegasi", "Delegasi: atlet klub yang diberangkatkan (baca-saja)."],
  notifikasi: ["klb-notifikasi", "Notifikasi akun klub."],
  sandi: ["klb-sandi", "Form Ubah kata sandi."],
};
const KLB_EXTRA: Record<string, [string, string][]> = {
  "klub-saya": [["klb-atlet-new", "Form Ajukan atlet baru."], ["klb-ubah", "Form Ubah profil klub: nama, logo, banner, profil & kontak, susunan pengurus."]],
  pengajuan: [["klb-pengajuan-new", "Form Buat pengajuan ke Pengurus Cabang."]],
};

async function moduleBlock(id: string, n: string) {
  const s = G[id];
  if (!s) return "";
  const steps = s.steps?.length ? `<div class="lbl">Langkah</div><ol class="steps">${s.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : "";
  const tips = s.tips?.length ? `<div class="tips"><div class="lbl">Perlu diperhatikan</div><ul>${s.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
  const map = CABANG ? CAB_SHOT : KLUB ? KLB_SHOT : MODULE_SHOT;
  const sh = map[id] ? await fig(map[id][0], map[id][1]) : "";
  const ex = CABANG ? CAB_EXTRA[id] : KLUB ? KLB_EXTRA[id] : undefined;
  const extra = ex ? (await Promise.all(ex.map(([n, c]) => fig(n, c)))).join("") : "";
  return `<div class="mod"><h4><span class="mn">${n}</span>${esc(s.title)}${s.href ? `<code>${s.href}</code>` : ""}</h4>
    <div class="who">Untuk: ${roleChips(s)}${s.perms ? `<span class="note">· mengikuti hak di Peran &amp; hak</span>` : ""}</div>
    <p>${esc(s.summary)}</p>${steps}${tips}${sh}${extra}</div>`;
}

const MODULE_GROUPS: [string, string, string[]][] = [
  ["A", "Dasar penggunaan", ["navigasi", "dashboard", "notifikasi", "sandi"]],
  ["B", "Konten situs publik", ["beranda", "wilayah", "berita", "events", "kalender", "galeri", "peta", "pengurus", "partner"]],
  ["C", "Keanggotaan", ["klub", "klub-saya", "atlet", "sdm", "persetujuan", "sistem-poin", "delegasi"]],
  ["D", "Administrasi organisasi", ["pengajuan", "laporan", "arsip", "pengumuman"]],
  ["E", "Pengaturan & pengawasan (superadmin)", ["akun", "peran", "aktivitas", "penyimpanan", "pelacakan"]],
];

/* ---------------- Isi bagian ---------------- */
type Sec = { title: string; html: string };
async function sections(): Promise<Sec[]> {
  const S: Sec[] = [];

  S.push({ title: TAGLINE, html: `
    <div class="hero-quote">“${TAGLINE}”</div>
    <p>Orienteering mengajarkan satu hal sederhana: setiap orang di lapangan bisa berlari ke arah yang berbeda, tetapi semua berpegang pada <b>peta yang sama</b>. Semangat itu yang kami bawa ke pengelolaan organisasi FONI DKI Jakarta.</p>
    <div class="two">
      <div class="card"><div class="k">Satu Peta</div><p>Satu sumber data dan satu platform untuk seluruh organisasi. Data klub, atlet, tenaga ahli, peta, kegiatan, dan berita dikelola di <b>SISDAT</b>, lalu tampil otomatis di <b>${SITE}</b>. Tidak ada lagi data ganda di grup percakapan, lembar kerja, dan berkas terpisah.</p></div>
      <div class="card"><div class="k">Seribu Sinergi</div><p>Pengurus Provinsi, Pengurus Cabang di enam wilayah, klub anggota, atlet, tenaga ahli, hingga mitra bekerja dalam alur yang sama: mengajukan, meninjau, menyetujui, dan melaporkan secara berjenjang, tercatat, dan dapat dilacak.</p></div>
    </div>
    <h3>Tujuan sosialisasi</h3>
    <ul>
      <li>Memperkenalkan situs resmi FONI DKI Jakarta dan SISDAT kepada seluruh pengurus.</li>
      <li>Menyamakan pemahaman tentang peran, hak akses, dan alur kerja berjenjang Provinsi, Cabang, dan Klub.</li>
      <li>Memastikan setiap akun dapat mulai menggunakan sistem secara mandiri, aman, dan tertib, serta menjaga kerahasiaan data anggota.</li>
    </ul>
    <h3>Manfaat bagi organisasi</h3>
    <table class="grid"><tr><th>Sebelum</th><th>Dengan Website &amp; SISDAT</th></tr>
      <tr><td>Data anggota tersebar di banyak berkas dan grup percakapan</td><td>Satu basis data terpusat, diperbarui oleh wilayah masing-masing</td></tr>
      <tr><td>Perubahan data sulit ditelusuri</td><td>Setiap pengajuan punya linimasa status dan jejak audit (siapa dan kapan)</td></tr>
      <tr><td>Informasi publik diperbarui manual</td><td>Data yang disimpan di SISDAT langsung tampil di situs</td></tr>
      <tr><td>Kartu anggota dibuat terpisah</td><td>Kartu anggota FIDI dengan QR verifikasi dicetak langsung dari sistem</td></tr>
      <tr><td>Laporan dan surat dikirim tanpa pelacakan</td><td>Pengajuan, laporan, dan arsip tersimpan dan terlacak secara berjenjang</td></tr></table>` });

  S.push({ title: "Gambaran Umum Sistem", html: `
    <p>Sistem FONI DKI Jakarta terdiri atas dua bagian yang saling terhubung:</p>
    <table class="grid"><tr><th style="width:24%">Bagian</th><th>Fungsi</th><th style="width:28%">Alamat</th></tr>
      <tr><td><b>Website publik</b></td><td>Wajah resmi organisasi untuk masyarakat, atlet, media, dan mitra: profil, berita, kegiatan, galeri, peta, dan direktori keanggotaan.</td><td><code>https://${SITE}</code></td></tr>
      <tr><td><b>SISDAT</b><br/><span class="muted">Sistem Data</span></td><td>Panel kerja internal untuk mengelola seluruh isi situs, keanggotaan, pengajuan, laporan, arsip, dan kartu anggota FIDI. Hanya untuk akun yang terdaftar.</td><td><code>https://${SITE}/admin</code></td></tr></table>
    <h3>Alur data</h3>
    <div class="flow">
      <div class="node"><b>Pengurus Klub</b><span>mengajukan data klub &amp; atlet</span></div><div class="arr">→</div>
      <div class="node"><b>Pengurus Cabang</b><span>meninjau &amp; mengelola wilayah</span></div><div class="arr">→</div>
      <div class="node"><b>Pengurus Provinsi</b><span>mengelola konten &amp; menyetujui</span></div><div class="arr">→</div>
      <div class="node hi"><b>SISDAT</b><span>satu basis data</span></div><div class="arr">→</div>
      <div class="node hi2"><b>Website publik</b><span>tampil otomatis</span></div>
    </div>
    <p>Data yang disimpan di SISDAT langsung tampil di situs (paling lambat sekitar 1 menit karena cache). Data pribadi tidak pernah tampil di situs publik; lihat Bagian 9.</p>
    <h3>Wilayah</h3>
    <p>Data dikelompokkan dalam enam wilayah: <b>Jakarta Pusat (P), Jakarta Utara (U), Jakarta Barat (B), Jakarta Selatan (S), Jakarta Timur (T), dan Kepulauan Seribu (K)</b>. Kode wilayah dipakai pada nomor kartu anggota FIDI. Setiap Pengurus Cabang mengelola data wilayahnya sendiri.</p>
    <h3>Perangkat yang didukung</h3>
    <ul><li>Situs dan SISDAT dapat dibuka di komputer, tablet, dan ponsel melalui peramban modern (Chrome, Safari, Edge, Firefox).</li><li>Tidak perlu memasang aplikasi. Seluruh waktu ditampilkan dalam WIB.</li></ul>` });

  S.push({ title: "Website Publik", html: `
    <p>Situs resmi dapat diakses siapa saja tanpa login. Setiap halaman memiliki judul, deskripsi, dan gambar pratinjau sendiri saat tautannya dibagikan ke WhatsApp atau media sosial.</p>
    <table class="grid"><tr><th style="width:22%">Halaman</th><th>Isi</th><th style="width:26%">Dikelola dari menu SISDAT</th></tr>
      <tr><td><b>Beranda</b><br/><code>/</code></td><td>Hero (video/gambar), angka keanggotaan, profil singkat, mitra pendukung, kegiatan mendatang, berita terbaru, prestasi FORNAS.</td><td>Tampilan beranda, Events, Berita, Mitra &amp; sponsor</td></tr>
      <tr><td><b>Profil</b><br/><code>/profil</code></td><td>Sejarah organisasi dan struktur kepengurusan per bidang.</td><td>Pengurus</td></tr>
      <tr><td><b>Berita</b><br/><code>/berita</code></td><td>Artikel, sorotan utama, kategori, dan sponsor.</td><td>Berita, Mitra &amp; sponsor</td></tr>
      <tr><td><b>Event</b><br/><code>/events</code></td><td>Kalender kegiatan, kegiatan mendatang, kegiatan sebelumnya, dan hasil lomba.</td><td>Events, Kalender kegiatan</td></tr>
      <tr><td><b>Galeri</b><br/><code>/galeri</code></td><td>Album foto per kegiatan, termasuk filter Prestasi.</td><td>Galeri kegiatan</td></tr>
      <tr><td><b>Galeri Peta</b><br/><code>/maps</code></td><td>Peta orienteering per wilayah, status Peta terbaru/lama, riwayat mapper, dan tombol Minta Akses Peta.</td><td>Galeri peta, Wilayah di situs</td></tr>
      <tr><td><b>Keanggotaan</b><br/><code>/keanggotaan</code></td><td>Direktori klub dan tenaga ahli per wilayah; halaman klub berisi profil, pengurus, atlet (dengan IOF ID), dan tenaga ahli.</td><td>Klub &amp; atlet, Tenaga ahli, Wilayah di situs</td></tr>
      <tr><td><b>Verifikasi FIDI</b><br/><code>/verifikasi/&lt;nomor&gt;</code></td><td>Pemeriksaan keaslian kartu anggota lewat QR: nama, jenis, klub, wilayah, dan status.</td><td>Otomatis dari data atlet dan tenaga ahli</td></tr>
      <tr><td><b>Kontak, Kebijakan Privasi, Ketentuan Layanan</b></td><td>Informasi kontak resmi dan ketentuan penggunaan situs.</td><td>-</td></tr></table>
    ${await fig("pub-beranda", "Beranda situs dengan usungan “Satu Peta, Seribu Sinergi”.")}
    ${await figPair(["pub-keanggotaan", "Direktori Keanggotaan per wilayah."], ["pub-klub", "Halaman profil klub."])}
    ${await figPair(["pub-maps", "Galeri Peta DKI Jakarta."], ["pub-events", "Event & Kompetisi dengan Kalender Kegiatan."])}
    ${await figPair(["pub-berita", "Pusat Berita."], ["pub-profil", "Profil dan sejarah organisasi."])}
    <div class="pair mob">${await fig("mob-beranda", "Tampilan ponsel: Beranda.", "mob")}${await fig("mob-keanggotaan", "Tampilan ponsel: Keanggotaan.", "mob")}</div>` });

  S.push({ title: "Mengenal SISDAT", html: `
    <p><b>SISDAT (Sistem Data)</b> adalah panel kerja internal FONI DKI Jakarta: tempat Pengurus Provinsi, Cabang, dan Klub mengelola konten situs, keanggotaan, pengajuan, laporan, arsip, dan kartu anggota FIDI.</p>
    <h3>Cara masuk</h3>
    <ol class="steps"><li>Buka <code>https://${SITE}/admin</code>.</li><li>Masukkan email dan kata sandi yang diberikan oleh superadmin.</li><li>Setelah masuk pertama kali, segera <b>ganti kata sandi</b> melalui menu akun (avatar di kanan atas) → Ubah kata sandi.</li><li>Keluar (logout) setelah selesai, terutama di perangkat bersama.</li></ol>
    ${await fig("adm-login", "Halaman masuk SISDAT.")}
    <h3>Tata letak layar</h3>
    <table class="grid"><tr><th style="width:28%">Area</th><th>Fungsi</th></tr>
      <tr><td>Menu samping (kiri)</td><td>Daftar menu sesuai hak akun Anda. Menu yang tidak menjadi hak Anda tidak tampil.</td></tr>
      <tr><td>Bilah atas</td><td>Pencarian cepat, tanggal, lonceng notifikasi (angka oranye = belum dibaca), dan menu akun.</td></tr>
      <tr><td>Area kerja</td><td>Daftar data dengan pencarian, filter, dan tombol tambah di kanan atas. Klik baris untuk membuka.</td></tr>
      <tr><td>Menu Panduan</td><td>Panduan lengkap yang otomatis menyesuaikan peran akun Anda, beserta tanya jawab.</td></tr></table>
    ${await fig("adm-panduan", "Menu Panduan di SISDAT: isinya menyesuaikan peran akun.")}` });

  const MATRIX = ["dashboard", "beranda", "berita", "events", "kalender", "galeri", "peta", "klub", "klub-saya", "atlet", "sdm", "persetujuan", "delegasi", "pengajuan", "laporan", "arsip", "sistem-poin", "pengumuman", "pengurus", "partner", "akun", "peran", "aktivitas", "penyimpanan", "fidi"];
  const SCOPE: Partial<Record<string, Partial<Record<Role, string>>>> = {
    peta: { cabang: "Wilayah" }, klub: { cabang: "Wilayah" }, atlet: { cabang: "Wilayah", klub: "Klub sendiri" }, sdm: { cabang: "Wilayah" },
    persetujuan: { cabang: "Wilayah" }, delegasi: { cabang: "Lihat", klub: "Lihat" }, dashboard: { cabang: "Wilayah" }, fidi: { cabang: "Wilayah", klub: "Klub sendiri" },
    pengajuan: { klub: "Ke cabang", cabang: "Ke provinsi" }, laporan: { cabang: "Ke provinsi" }, "klub-saya": { klub: "Ajukan" },
  };
  S.push({ title: "Peran & Hak Akses", html: `
    <p>Setiap akun memiliki satu peran. Peran menentukan menu yang tampil dan data yang bisa dilihat atau diubah. Pembatasan berlaku di aplikasi dan di basis data.</p>
    <table class="grid">${ROLES.map((r) => `<tr><td style="width:26%"><span class="chip chip-${r}">${ROLE_LABEL[r]}</span></td><td><b>${esc(ROLE_INTRO[r].title)}</b><br/>${esc(ROLE_INTRO[r].body)}</td></tr>`).join("")}</table>
    <h3>Matriks menu per peran (bawaan)</h3>
    <table class="grid matrix"><tr><th>Menu</th>${ROLES.map((r) => `<th>${ROLE_LABEL[r]}</th>`).join("")}</tr>
      ${MATRIX.filter((id) => G[id]).map((id) => `<tr><td>${esc(G[id].title)}</td>${ROLES.map((r) => { const has = G[id].roles.includes(r); const sc = SCOPE[id]?.[r]; return `<td class="c">${has ? `<span class="ok">✓</span>${sc ? `<small>${sc}</small>` : ""}` : `<span class="no">-</span>`}</td>`; }).join("")}</tr>`).join("")}</table>
    <p class="muted">Pengurus Cabang selalu dibatasi pada wilayahnya, dan Pengurus Klub pada klubnya. Superadmin dapat mengubah hak Admin, Cabang, dan Klub di menu <b>Peran &amp; hak</b>; hak kelola akun dan peran tidak bisa didelegasikan.</p>
    <h3>Aturan akun</h3>
    <ul><li>Satu wilayah hanya memiliki <b>satu akun Pengurus Cabang</b>, dan satu klub hanya <b>satu akun Pengurus Klub</b>.</li><li>Akun dibuat oleh superadmin. Pengurus Cabang dapat mengajukan akun untuk klub di wilayahnya melalui menu Pengajuan.</li><li>Akun tidak boleh dipinjamkan. Bila pemegang akun berganti, minta superadmin mencabut akun lama dan membuat akun baru.</li></ul>
    ${await fig("adm-peran", MODULE_SHOT.peran[1])}` });

  const flow = (steps: [string, string][]) => `<div class="flow v">${steps.map(([a, b], i) => `${i ? '<div class="arr">↓</div>' : ""}<div class="node"><b>${a}</b><span>${b}</span></div>`).join("")}</div>`;
  S.push({ title: "Alur Kerja Berjenjang", html: `
    <p>Prinsip utamanya: <b>klub mengajukan, cabang meninjau, provinsi menetapkan</b>. Setiap langkah memicu notifikasi dan tercatat di linimasa (siapa dan kapan, dalam WIB).</p>
    <div class="flows">
      <div><h4>1. Perubahan data atlet &amp; profil klub</h4>${flow([["Pengurus Klub", "Ajukan atlet baru / ubah / hapus, atau ubah profil klub"], ["Pengurus Cabang", "Persetujuan atlet: Setujui atau Tolak dengan alasan"], ["Data diperbarui", "Langsung tampil di situs; pengaju menerima notifikasi"]])}</div>
      <div><h4>2. Pengajuan umum</h4>${flow([["Pengaju", "Event/kegiatan, peta, sertifikasi SDM, umum + lampiran"], ["Peninjau", "Setujui, Minta perbaikan, atau Tolak (dengan catatan)"], ["Perbaikan", "Pengaju memperbaiki dan mengajukan ulang"]])}</div>
      <div><h4>3. Laporan</h4>${flow([["Pengurus Cabang", "Laporan bulanan, kegiatan, tahunan, khusus"], ["Pengurus Provinsi", "Terima atau Minta perbaikan"], ["Pengurus Pusat", "Laporan provinsi ditandai Sudah diserahkan"]])}</div>
      <div><h4>4. Akun Pengurus Klub baru</h4>${flow([["Pengurus Cabang", "Klub & atlet → Ajukan akun (email & kontak)"], ["Pengurus Provinsi", "Setujui & buat akun"], ["Pengurus Klub", "Menerima email & sandi awal, lalu mengganti sandi"]])}</div>
    </div>
    <h3>Delegasi (kontingen)</h3>
    <p>Pengurus Provinsi membentuk delegasi untuk agenda di luar (misalnya FORNAS), menambahkan kategori lomba, dan memasukkan atlet dari klub mana pun. Pengurus Cabang wilayah asal dan akun klub atlet tersebut langsung menerima notifikasi, termasuk saat hasil lomba diisi. Atlet berlomba atas nama FONI DKI Jakarta.</p>
    <h3>Status yang perlu dikenali</h3>
    <table class="grid"><tr><th style="width:28%">Status</th><th>Arti</th></tr>
      <tr><td>Menunggu</td><td>Sudah dikirim dan belum ditinjau. Pengaju masih bisa membatalkan.</td></tr>
      <tr><td>Minta perbaikan</td><td>Peninjau meminta perubahan; lihat catatan, perbaiki, lalu ajukan ulang.</td></tr>
      <tr><td>Disetujui / Diterima</td><td>Selesai dan terkunci; tidak bisa diubah atau dihapus.</td></tr>
      <tr><td>Ditolak</td><td>Tidak diterapkan; alasan tercantum pada pengajuan.</td></tr>
      <tr><td>Draf</td><td>Belum dikirim; hanya terlihat oleh pembuatnya.</td></tr></table>` });

  let mods = `<p>Bagian ini merangkum setiap menu SISDAT: siapa yang memakainya, langkah kerja, dan hal yang perlu diperhatikan. Isinya sama dengan menu <b>Panduan</b> di SISDAT, yang selalu memuat versi terbaru.</p>`;
  for (const [k, title, ids] of MODULE_GROUPS) {
    mods += `<h3 class="grp">${k}. ${title}</h3>`;
    let i = 0;
    for (const id of ids) mods += await moduleBlock(id, `${k}${++i}`);
  }
  S.push({ title: "Panduan Menu SISDAT", html: mods });

  const fidi = G.fidi;
  S.push({ title: "Kartu Anggota FIDI", html: `
    <p>${esc(fidi.summary)}</p>
    <table class="grid"><tr><th style="width:30%">Jenis</th><th>Format nomor</th><th>Contoh</th></tr>
      <tr><td>Atlet</td><td><code>FIDI-A-&lt;wilayah&gt;-&lt;urut&gt;</code></td><td><code>FIDI-A-B-00012</code></td></tr>
      <tr><td>Tenaga ahli</td><td><code>FIDI-S-&lt;wilayah&gt;-&lt;urut&gt;</code></td><td><code>FIDI-S-S-00003</code></td></tr></table>
    <p class="muted">Kode wilayah: P Pusat, U Utara, B Barat, S Selatan, T Timur, K Kepulauan Seribu. Nomor diberikan otomatis dan tidak berubah.</p>
    <div class="lbl">Langkah</div><ol class="steps">${fidi.steps!.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    <div class="tips"><div class="lbl">Perlu diperhatikan</div><ul>${fidi.tips!.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` });

  S.push({ title: "Keamanan & Privasi Data", html: `
    <p>SISDAT menyimpan data pribadi anggota. Setiap pemegang akun ikut bertanggung jawab menjaga kerahasiaannya.</p>
    <table class="grid two"><tr><th>Tampil di situs publik</th><th>Tidak pernah tampil di situs publik</th></tr>
      <tr><td><ul><li>Nama klub, logo, banner, wilayah, profil, dan kontak klub</li><li>Nama pengurus klub dan periodenya</li><li>Nama atlet, kelas, poin, dan IOF ID</li><li>Nama, keahlian, telepon, dan status sertifikasi tenaga ahli</li><li>Berita, kegiatan, galeri, dan peta yang diterbitkan</li></ul></td>
      <td><ul><li>Data diri atlet: tanggal lahir, kontak, alamat, SI card</li><li>Nomor WhatsApp pengurus klub</li><li>Dokumen sertifikat tenaga ahli</li><li>Lampiran pengajuan, laporan, dokumen event, dan arsip</li><li>Riwayat aktivitas dan data akun</li></ul></td></tr></table>
    <h3>Kewajiban pemegang akun</h3>
    <ul>
      <li>Jangan membagikan email dan kata sandi kepada siapa pun, termasuk sesama pengurus.</li>
      <li>Gunakan kata sandi minimal 8 karakter dengan huruf dan angka; setelah 5 kali salah, formulir ubah sandi dikunci 15 menit.</li>
      <li>Keluar dari SISDAT setelah memakai perangkat bersama.</li>
      <li>Pastikan nomor telepon tenaga ahli sudah disetujui pemiliknya sebelum ditampilkan.</li>
      <li>Cantumkan sumber untuk gambar milik pihak lain; gunakan gambar milik sendiri atau yang diizinkan.</li>
      <li>Dokumen arsip dibuka lewat tautan sementara (1 jam); jangan menyebarkan berkas internal ke luar.</li>
    </ul>
    <h3>Jejak audit</h3>
    <p>Setiap tambah, ubah, dan hapus data, serta masuk dan keluar akun, tercatat otomatis (siapa, kapan, dan kolom yang berubah) di Riwayat aktivitas yang hanya dapat dilihat superadmin. Setiap data juga mencatat dibuat dan terakhir diubah oleh siapa.</p>
    <div style="break-inside:avoid"><h3>Batas unggahan</h3>
    <table class="grid"><tr><th>Jenis berkas</th><th>Format</th><th>Batas</th></tr>
      <tr><td>Gambar (berita, klub, peta, atlet)</td><td>JPG, PNG, WebP, GIF</td><td>Maks 5 MB per berkas (diperkecil otomatis)</td></tr>
      <tr><td>Foto galeri kegiatan</td><td>Gambar</td><td>Diperkecil otomatis; maks 120 foto per kegiatan</td></tr>
      <tr><td>Video hero beranda</td><td>MP4, WebM, atau tautan YouTube</td><td>Maks 80 MB</td></tr>
      <tr><td>Lampiran pengajuan &amp; sertifikat</td><td>PDF, gambar, Word, Excel</td><td>Maks 1,5 MB per berkas, 8 berkas</td></tr>
      <tr><td>Arsip organisasi</td><td>PDF, gambar, Word, Excel</td><td>Maks 1,5 MB per berkas, 20 berkas</td></tr>
      <tr><td>Hasil lomba</td><td>PDF, gambar, CSV/Excel</td><td>Maks 2 MB per berkas</td></tr></table></div>` });

  const CHECK: Record<Role, string[]> = {
    superadmin: ["Ganti kata sandi bawaan.", "Periksa pengaturan Peran & hak sesuai kebijakan organisasi.", "Buat akun Admin Provinsi dan akun Pengurus Cabang untuk setiap wilayah.", "Setujui permohonan akun Pengurus Klub dari cabang.", "Pantau Riwayat aktivitas dan Penyimpanan secara berkala."],
    admin: ["Masuk dan ganti kata sandi.", "Periksa Tampilan beranda, Wilayah di situs, dan struktur Pengurus.", "Lengkapi Events, Kalender kegiatan, Berita, dan Galeri.", "Tinjau Pengajuan dan Laporan dari cabang secara rutin.", "Siapkan delegasi untuk agenda di luar."],
    cabang: ["Masuk dan ganti kata sandi.", "Periksa daftar klub wilayah; lengkapi profil, logo, dan status Terdaftar resmi.", "Ajukan akun Pengurus Klub untuk klub yang belum memiliki akun.", "Lengkapi data atlet (termasuk IOF ID), tenaga ahli, dan peta wilayah.", "Tinjau Persetujuan atlet dari klub; kirim laporan ke provinsi."],
    klub: ["Masuk dan ganti kata sandi.", "Buka Klub saya; periksa profil, logo, banner, dan susunan pengurus.", "Ajukan atlet baru atau perubahan data atlet.", "Pantau status di Riwayat pengajuan dan notifikasi.", "Unduh dan cetak kartu FIDI atlet klub."],
  };
  S.push({ title: "Langkah Memulai per Peran", html: `
    <p>Daftar periksa berikut membantu setiap pemegang akun mulai bekerja pada minggu pertama.</p>
    <div class="checks">${ROLES.map((r) => `<div class="check"><div class="ch"><span class="chip chip-${r}">${ROLE_LABEL[r]}</span></div><ol>${CHECK[r].map((x) => `<li><span class="box"></span>${x}</li>`).join("")}</ol></div>`).join("")}</div>
    <h3>Rencana pelaksanaan sosialisasi</h3>
    <table class="grid"><tr><th style="width:22%">Tahap</th><th>Kegiatan</th><th style="width:26%">Peserta</th></tr>
      <tr><td>1. Pengenalan</td><td>Paparan Website &amp; SISDAT berdasarkan dokumen ini</td><td>Seluruh pengurus</td></tr>
      <tr><td>2. Pembagian akun</td><td>Pembuatan dan penyerahan akun, penggantian kata sandi</td><td>Superadmin, Cabang, Klub</td></tr>
      <tr><td>3. Praktik</td><td>Latihan langsung: input atlet, pengajuan, persetujuan, cetak FIDI</td><td>Cabang dan Klub</td></tr>
      <tr><td>4. Pendampingan</td><td>Tanya jawab dan pendampingan selama 1 bulan pertama</td><td>Seluruh pengguna</td></tr>
      <tr><td>5. Evaluasi</td><td>Kelengkapan data per wilayah dan masukan perbaikan</td><td>Pengurus Provinsi</td></tr></table>` });

  S.push({ title: "Tanya Jawab", html: `<div class="faq">${FAQ.map((f) => `<div class="qa"><div class="q">${esc(f.q)}</div><div class="a">${esc(f.a)}</div></div>`).join("")}</div>` });

  S.push({ title: "Penutup", html: `
    <p>Website dan SISDAT adalah peta bersama bagi seluruh keluarga besar FONI DKI Jakarta. Semakin lengkap dan tertib data yang kita isi, semakin kuat pembinaan atlet, semakin mudah koordinasi antarwilayah, dan semakin baik citra organisasi di mata publik dan mitra.</p>
    <div class="hero-quote sm">“${TAGLINE}”</div>
    <h3>Bantuan</h3>
    <table class="grid"><tr><th style="width:36%">Kebutuhan</th><th>Hubungi</th></tr>
      <tr><td>Panduan penggunaan menu</td><td>Menu <b>Panduan</b> di SISDAT</td></tr>
      <tr><td>Akun baru, lupa kata sandi, perubahan hak akses</td><td>Superadmin FONI DKI Jakarta</td></tr>
      <tr><td>Pertanyaan data wilayah atau klub</td><td>Pengurus Cabang masing-masing wilayah</td></tr>
      <tr><td>Kendala teknis dan masukan sistem</td><td>Sekretariat FONI Pengurus Provinsi DKI Jakarta · fonijakarta@gmail.com</td></tr></table>` });
  return S;
}


/* ---------------- Versi Pengurus Cabang ---------------- */
async function sectionsCabang(): Promise<Sec[]> {
  const U = await sections(); figNo = 0;
  const pick = (t: string) => U.find((x) => x.title === t)!;
  const has = (g: GuideSection) => g.roles.includes("cabang");
  const S: Sec[] = [];

  S.push({ title: TAGLINE, html: `
    <div class="hero-quote">“${TAGLINE}”</div>
    <p>Dalam orienteering, setiap peserta berlari ke arah yang berbeda tetapi berpegang pada <b>peta yang sama</b>. Di FONI DKI Jakarta, peta itu adalah <b>SISDAT</b>: satu sumber data yang tampil otomatis di <b>${SITE}</b>.</p>
    <div class="two">
      <div class="card"><div class="k">Satu Peta</div><p>Data klub, atlet, tenaga ahli, dan peta wilayah Anda tersimpan di satu tempat dan langsung menjadi data resmi organisasi. Tidak perlu lagi mengirim rekap lewat grup atau lembar kerja.</p></div>
      <div class="card"><div class="k">Seribu Sinergi</div><p>Pengurus Cabang menjadi simpul antara klub dan Pengurus Provinsi: menerima pengajuan klub, meninjau, menyetujui, lalu melapor ke provinsi. Semua tercatat dan dapat dilacak.</p></div>
    </div>
    <h3>Posisi Pengurus Cabang</h3>
    <div class="flow"><div class="node"><b>Klub di wilayah</b><span>mengajukan data atlet &amp; profil klub</span></div><div class="arr">→</div><div class="node hi"><b>Pengurus Cabang</b><span>meninjau, mengelola, melapor</span></div><div class="arr">→</div><div class="node"><b>Pengurus Provinsi</b><span>menyetujui &amp; menetapkan</span></div><div class="arr">→</div><div class="node hi2"><b>Website publik</b><span>tampil otomatis</span></div></div>
    <h3>Tujuan dokumen ini</h3>
    <ul><li>Memahami tugas, wewenang, dan batas akses akun Pengurus Cabang.</li><li>Mampu mengelola klub, atlet, tenaga ahli, dan peta wilayah secara mandiri.</li><li>Menjalankan alur persetujuan klub, pengajuan, dan laporan ke Pengurus Provinsi.</li><li>Menjaga kelengkapan dan kerahasiaan data anggota di wilayah.</li></ul>` });

  S.push(pick("Gambaran Umum Sistem"));

  S.push({ title: "Peran Pengurus Cabang", html: `
    <p>${esc(ROLE_INTRO.cabang.body)}</p>
    <h3>Tugas utama</h3>
    <table class="grid"><tr><th style="width:30%">Tugas</th><th>Uraian</th></tr>
      <tr><td><b>Pengelola data wilayah</b></td><td>Menambah dan memperbarui klub, atlet (termasuk IOF ID), tenaga ahli, dan peta di wilayah Anda.</td></tr>
      <tr><td><b>Peninjau pengajuan klub</b></td><td>Menyetujui atau menolak perubahan data atlet dan profil klub yang diajukan akun Pengurus Klub.</td></tr>
      <tr><td><b>Penghubung ke provinsi</b></td><td>Mengajukan kegiatan, peta, sertifikasi SDM, dan permohonan akun klub; mengirim laporan berkala ke Pengurus Provinsi.</td></tr>
      <tr><td><b>Penerbit kartu FIDI</b></td><td>Mengunduh dan mencetak kartu anggota FIDI untuk atlet dan tenaga ahli di wilayah Anda.</td></tr>
      <tr><td><b>Pemantau delegasi</b></td><td>Menerima notifikasi dan melihat hasil atlet wilayah Anda yang diberangkatkan dalam delegasi FONI DKI Jakarta.</td></tr></table>
    <h3>Menu yang tersedia untuk akun Cabang</h3>
    <table class="grid"><tr><th style="width:28%">Menu</th><th style="width:22%">Cakupan</th><th>Yang bisa dilakukan</th></tr>
      <tr><td>Dashboard</td><td>Wilayah</td><td>Ringkasan angka wilayah, pengajuan menunggu, aksi cepat</td></tr>
      <tr><td>Klub &amp; atlet</td><td>Wilayah</td><td>Tambah klub dan atlet; ubah/hapus data buatan sendiri; ajukan akun klub</td></tr>
      <tr><td>Rekap atlet</td><td>Wilayah</td><td>Cari, saring, lihat detail, unduh kartu FIDI</td></tr>
      <tr><td>Tenaga ahli</td><td>Wilayah</td><td>Tambah dan kelola mapper, course planner, event adviser</td></tr>
      <tr><td>Galeri peta</td><td>Wilayah</td><td>Tambah peta dan riwayat pembaruan mapper</td></tr>
      <tr><td>Persetujuan atlet</td><td>Klub di wilayah</td><td>Setujui atau tolak pengajuan dari akun klub</td></tr>
      <tr><td>Pengajuan</td><td>Ke provinsi</td><td>Buat pengajuan dan tinjau pengajuan dari klub</td></tr>
      <tr><td>Laporan</td><td>Ke provinsi</td><td>Buat, simpan draf, dan kirim laporan</td></tr>
      <tr><td>Delegasi</td><td>Lihat saja</td><td>Melihat atlet wilayah dan hasilnya</td></tr>
      <tr><td>Notifikasi, Panduan, Ubah kata sandi</td><td>Akun sendiri</td><td>Pemberitahuan, panduan sesuai peran, keamanan akun</td></tr></table>
    <h3>Batas kewenangan</h3>
    <div class="tips"><ul>
      <li><b>Hanya wilayah sendiri.</b> Kolom wilayah terkunci otomatis; data wilayah lain tidak terlihat.</li>
      <li><b>Ubah dan hapus hanya untuk data yang Anda buat.</b> Data yang dibuat Pengurus Provinsi atau akun lain tampil dengan tombol <b>Lihat</b> dan form baca-saja. Bila perlu perubahan, hubungi Pengurus Provinsi atau ajukan lewat menu Pengajuan. Menambah data baru di wilayah sendiri tetap boleh.</li>
      <li><b>Tidak mengelola konten situs:</b> berita, events, kalender, galeri kegiatan, pengurus, mitra, arsip, dan pengumuman dikelola Pengurus Provinsi.</li>
      <li><b>Tidak membuat akun.</b> Akun Pengurus Klub diajukan oleh cabang lalu dibuat saat disetujui Pengurus Provinsi.</li>
      <li>Satu wilayah hanya memiliki <b>satu akun Pengurus Cabang</b>. Jangan meminjamkan akun; minta superadmin bila pemegang akun berganti.</li>
    </ul></div>` });

  S.push({ title: "Website Publik & Data Wilayah", html: `
    <p>Data yang Anda kelola di SISDAT langsung tampil di situs resmi. Halaman yang paling dipengaruhi data cabang:</p>
    <table class="grid"><tr><th style="width:26%">Halaman</th><th>Data dari cabang yang tampil</th></tr>
      <tr><td><b>Keanggotaan</b><br/><code>/keanggotaan</code></td><td>Daftar klub dan tenaga ahli per wilayah, beserta jumlah atlet.</td></tr>
      <tr><td><b>Halaman klub</b><br/><code>/keanggotaan/&lt;klub&gt;</code></td><td>Banner, logo, profil &amp; kontak, nama pengurus dan periode, daftar atlet beserta IOF ID, dan tenaga ahli klub.</td></tr>
      <tr><td><b>Galeri Peta</b><br/><code>/maps</code></td><td>Peta wilayah, status Peta terbaru/lama, dan riwayat mapper.</td></tr>
      <tr><td><b>Verifikasi FIDI</b><br/><code>/verifikasi/&lt;nomor&gt;</code></td><td>Keaslian kartu anggota atlet dan tenaga ahli wilayah Anda.</td></tr></table>
    <div class="tips"><div class="lbl">Ingat</div><ul><li>Nomor WhatsApp pengurus klub, data diri atlet, dan dokumen sertifikat <b>tidak pernah</b> tampil di situs.</li><li>Nomor telepon tenaga ahli <b>tampil</b> di situs; pastikan sudah disetujui pemiliknya.</li><li>Klub tanpa logo/banner memakai gambar bawaan FONI DKI Jakarta. Lengkapi logo agar pratinjau tautan di WhatsApp tampil menarik.</li></ul></div>
    ${await figPair(["pub-keanggotaan", "Direktori Keanggotaan per wilayah."], ["pub-klub", "Halaman profil klub di situs."])}
    ${await fig("pub-maps", "Galeri Peta: peta wilayah dengan status dan riwayat mapper.")}` });

  S.push({ title: "Mengenal SISDAT", html: `
    <h3>Cara masuk</h3>
    <ol class="steps"><li>Buka <code>https://${SITE}/admin</code>.</li><li>Masukkan email dan kata sandi akun Pengurus Cabang dari superadmin.</li><li>Setelah masuk pertama kali, segera <b>ganti kata sandi</b>: avatar di kanan atas → Ubah kata sandi.</li><li>Keluar (logout) setelah selesai, terutama di perangkat bersama.</li></ol>
    ${await fig("adm-login", "Halaman masuk SISDAT.")}
    <h3>Tampilan akun Pengurus Cabang</h3>
    <p>Menu samping hanya memuat menu yang menjadi hak cabang, dan semua daftar otomatis tersaring ke wilayah Anda. Nama wilayah tampil di bawah judul setiap halaman.</p>
    ${await fig("cab-dashboard", "Dashboard akun Pengurus Cabang.")}
    <table class="grid"><tr><th style="width:28%">Area</th><th>Fungsi</th></tr>
      <tr><td>Menu samping</td><td>Umum (Dashboard, Notifikasi, Panduan), Konten (Galeri peta), Keanggotaan (Klub &amp; atlet, Rekap atlet, Tenaga ahli, Persetujuan atlet), Administrasi (Pengajuan, Laporan, Delegasi).</td></tr>
      <tr><td>Bilah atas</td><td>Pencarian cepat atlet, klub, dan nomor FIDI; lonceng notifikasi; menu akun.</td></tr>
      <tr><td>Panduan</td><td>Panduan lengkap khusus Pengurus Cabang beserta tanya jawab, selalu versi terbaru.</td></tr></table>
    ${await fig("cab-panduan", "Menu Panduan pada akun Pengurus Cabang.")}` });

  S.push(pick("Alur Kerja Berjenjang"));

  let mods = `<p>Panduan setiap menu yang tersedia untuk akun Pengurus Cabang, dengan tampilan layar dari akun cabang. Isinya sama dengan menu <b>Panduan</b> di SISDAT.</p>`;
  const groups: [string, string, string[]][] = [
    ["A", "Dasar penggunaan", ["navigasi", "dashboard", "notifikasi", "sandi"]],
    ["B", "Keanggotaan wilayah", ["klub", "atlet", "sdm", "persetujuan", "delegasi"]],
    ["C", "Peta wilayah", ["peta"]],
    ["D", "Administrasi ke Pengurus Provinsi", ["pengajuan", "laporan"]],
    ["E", "Situs & jejak data", ["situs-publik", "pelacakan"]],
  ];
  for (const [k, title, ids] of groups) {
    mods += `<h3 class="grp">${k}. ${title}</h3>`;
    let i = 0;
    for (const id of ids.filter((x) => G[x] && has(G[x]))) mods += await moduleBlock(id, `${k}${++i}`);
  }
  S.push({ title: "Panduan Menu untuk Cabang", html: mods });

  S.push(pick("Kartu Anggota FIDI"));
  S.push(pick("Keamanan & Privasi Data"));

  S.push({ title: "Agenda Rutin Pengurus Cabang", html: `
    <table class="grid"><tr><th style="width:20%">Waktu</th><th>Kegiatan di SISDAT</th></tr>
      <tr><td><b>Setiap hari</b><br/><span class="muted">(cukup 5 menit)</span></td><td>Cek lonceng notifikasi dan peringatan kuning di Dashboard. Tinjau <b>Persetujuan atlet</b> dan <b>Pengajuan</b> dari klub agar tidak menumpuk (sasaran: diputus maksimal 3 hari kerja).</td></tr>
      <tr><td><b>Setiap minggu</b></td><td>Periksa klub yang belum memiliki akun dan ajukan akunnya. Lengkapi data atlet baru, foto, dan IOF ID.</td></tr>
      <tr><td><b>Setiap bulan</b></td><td>Kirim <b>laporan bulanan</b> ke Pengurus Provinsi (kegiatan, prestasi, keanggotaan, kendala, rencana). Perbarui tenaga ahli dan status sertifikasinya.</td></tr>
      <tr><td><b>Setelah kegiatan</b></td><td>Kirim laporan kegiatan dengan foto dan bukti. Bila peta diperbarui, tambahkan riwayat pembaruan di Galeri peta.</td></tr>
      <tr><td><b>Setiap tahun</b></td><td>Kirim laporan tahunan. Cetak ulang kartu FIDI yang masa berlakunya habis (31 Desember). Tinjau status Aktif/Nonaktif atlet dan status Terdaftar resmi klub.</td></tr></table>
    <h3>Daftar periksa minggu pertama</h3>
    <div class="check"><ol>${["Masuk ke SISDAT dan ganti kata sandi.", "Baca menu Panduan untuk Pengurus Cabang.", "Periksa seluruh klub wilayah: nama, logo, banner, profil, dan status Terdaftar resmi.", "Ajukan akun Pengurus Klub untuk klub yang belum memiliki akun.", "Lengkapi data atlet (kelas, foto, IOF ID) dan tenaga ahli wilayah.", "Periksa peta wilayah di Galeri peta; tambahkan peta yang belum tercatat.", "Uji unduh satu kartu FIDI dan cocokkan ukurannya saat dicetak (skala 100%).", "Sosialisasikan alur pengajuan kepada pengurus klub di wilayah Anda."].map((x) => `<li><span class="box"></span>${x}</li>`).join("")}</ol></div>
    <h3>Indikator wilayah yang tertib</h3>
    <ul><li>Semua klub aktif memiliki akun Pengurus Klub, logo, dan profil lengkap.</li><li>Tidak ada pengajuan yang menunggu lebih dari 3 hari kerja.</li><li>Laporan bulanan terkirim sebelum tanggal 10 bulan berikutnya.</li><li>Seluruh atlet aktif memiliki foto dan kartu FIDI.</li></ul>` });

  S.push({ title: "Tanya Jawab", html: `<div class="faq">${FAQ.filter((f) => f.roles.includes("cabang")).map((f) => `<div class="qa"><div class="q">${esc(f.q)}</div><div class="a">${esc(f.a)}</div></div>`).join("")}
    <div class="qa"><div class="q">Kenapa saya tidak bisa mengubah klub atau atlet tertentu?</div><div class="a">Data tersebut dibuat oleh Pengurus Provinsi atau akun lain, sehingga tampil baca-saja. Hubungi Pengurus Provinsi atau ajukan perubahan lewat menu Pengajuan.</div></div>
    <div class="qa"><div class="q">Klub di wilayah saya ingin punya akun sendiri. Apa yang harus dilakukan?</div><div class="a">Buka Klub &amp; atlet, klik Ajukan akun pada baris klub, lalu isi email dan kontak pengurus klub. Akun dibuat otomatis saat Pengurus Provinsi menyetujui, dan sandi awal diteruskan kepada klub.</div></div>
    <div class="qa"><div class="q">Apakah klub membuat laporan sendiri?</div><div class="a">Tidak. Laporan tingkat klub dirangkum oleh Pengurus Cabang dalam laporan cabang ke Pengurus Provinsi.</div></div></div>` });

  S.push(pick("Penutup"));
  return S;
}


/* ---------------- Versi Pengurus Klub ---------------- */
async function sectionsKlub(): Promise<Sec[]> {
  const U = await sections(); figNo = 0;
  const pick = (t: string) => U.find((x) => x.title === t)!;
  const has = (g: GuideSection) => g.roles.includes("klub");
  const flow = (steps: [string, string][]) => `<div class="flow v">${steps.map(([a, b], i) => `${i ? '<div class="arr">↓</div>' : ""}<div class="node${i === 0 ? " hi" : ""}"><b>${a}</b><span>${b}</span></div>`).join("")}</div>`;
  const S: Sec[] = [];

  S.push({ title: TAGLINE, html: `
    <div class="hero-quote">“${TAGLINE}”</div>
    <p>Dalam orienteering, setiap atlet berlari dengan rute pilihannya sendiri, tetapi semua memakai <b>peta yang sama</b>. Di FONI DKI Jakarta, peta itu adalah <b>SISDAT</b>: satu sumber data yang tampil otomatis di <b>${SITE}</b>.</p>
    <div class="two">
      <div class="card"><div class="k">Satu Peta</div><p>Profil klub dan data atlet Anda tersimpan di satu tempat dan menjadi data resmi FONI DKI Jakarta: tampil di halaman klub, tercetak di kartu FIDI, dan dipakai saat pemilihan delegasi.</p></div>
      <div class="card"><div class="k">Seribu Sinergi</div><p>Klub mengajukan, Pengurus Cabang meninjau, Pengurus Provinsi menetapkan. Setiap pengajuan tercatat dan statusnya bisa Anda pantau kapan saja.</p></div>
    </div>
    <h3>Posisi Pengurus Klub</h3>
    <div class="flow"><div class="node hi"><b>Pengurus Klub</b><span>mengajukan data atlet &amp; profil klub</span></div><div class="arr">→</div><div class="node"><b>Pengurus Cabang</b><span>meninjau &amp; menyetujui</span></div><div class="arr">→</div><div class="node"><b>Pengurus Provinsi</b><span>menetapkan &amp; membina</span></div><div class="arr">→</div><div class="node hi2"><b>Halaman klub</b><span>tampil di situs</span></div></div>
    <h3>Manfaat bagi klub</h3>
    <ul><li>Klub punya <b>halaman profil resmi</b> di situs FONI DKI Jakarta yang bisa dibagikan ke calon anggota dan mitra.</li><li>Atlet terdaftar resmi, lengkap dengan <b>IOF ID</b> dan <b>kartu anggota FIDI</b> ber-QR verifikasi.</li><li>Data atlet menjadi dasar pemilihan <b>delegasi</b> FONI DKI Jakarta, misalnya ke FORNAS.</li><li>Pengajuan ke Pengurus Cabang lebih cepat, tertulis, dan terlacak.</li></ul>` });

  S.push(pick("Gambaran Umum Sistem"));

  S.push({ title: "Peran Pengurus Klub", html: `
    <p>${esc(ROLE_INTRO.klub.body)}</p>
    <h3>Menu yang tersedia untuk akun Klub</h3>
    <table class="grid"><tr><th style="width:28%">Menu</th><th>Yang bisa dilakukan</th></tr>
      <tr><td>Klub saya</td><td>Melihat data klub dan atlet; mengajukan atlet baru, perubahan, atau penghapusan atlet; mengajukan perubahan profil klub; memantau Riwayat pengajuan; mengunduh kartu FIDI.</td></tr>
      <tr><td>Rekap atlet</td><td>Melihat seluruh atlet klub beserta detail, poin, IOF ID, dan riwayat delegasi.</td></tr>
      <tr><td>Pengajuan</td><td>Mengirim pengajuan (kegiatan, peta, sertifikasi SDM, umum) beserta lampiran ke Pengurus Cabang.</td></tr>
      <tr><td>Delegasi</td><td>Melihat atlet klub yang diberangkatkan dan hasilnya (baca-saja).</td></tr>
      <tr><td>Notifikasi, Panduan, Ubah kata sandi</td><td>Pemberitahuan keputusan, panduan khusus Pengurus Klub, dan keamanan akun.</td></tr></table>
    <h3>Batas kewenangan</h3>
    <div class="tips"><ul>
      <li><b>Semua perubahan diajukan dulu.</b> Data atlet dan profil klub baru berlaku setelah <b>disetujui Pengurus Cabang</b> wilayah Anda.</li>
      <li><b>Hanya klub sendiri.</b> Akun klub tidak dapat melihat data klub lain.</li>
      <li><b>Wilayah dan status Terdaftar resmi</b> klub hanya bisa diubah oleh Pengurus Cabang.</li>
      <li><b>Klub tidak membuat laporan.</b> Laporan tingkat klub dirangkum oleh Pengurus Cabang.</li>
      <li>Satu klub hanya memiliki <b>satu akun Pengurus Klub</b>. Jangan meminjamkan akun; bila pengurus berganti, hubungi Pengurus Cabang agar akun dipindahkan.</li>
    </ul></div>
    <h3>Cara mendapatkan akun klub</h3>
    ${flow([["Pengurus Klub", "Menghubungi Pengurus Cabang wilayah: nama klub, email, dan kontak pengurus"], ["Pengurus Cabang", "Mengajukan akun klub melalui SISDAT"], ["Pengurus Provinsi", "Menyetujui & membuat akun; email dan sandi awal diteruskan ke klub"], ["Pengurus Klub", "Masuk dan segera mengganti kata sandi"]])}` });

  S.push({ title: "Halaman Klub di Website", html: `
    <p>Setiap klub memiliki halaman resmi di <code>${SITE}/keanggotaan/&lt;nama-klub&gt;</code>. Isinya berasal dari data klub di SISDAT yang sudah disetujui.</p>
    <table class="grid"><tr><th style="width:30%">Bagian halaman</th><th>Sumber data</th></tr>
      <tr><td>Banner &amp; logo</td><td>Ubah profil klub. Tanpa banner, klub memakai banner bawaan FONI DKI Jakarta; logo tampil juga di pratinjau tautan WhatsApp.</td></tr>
      <tr><td>Profil &amp; kontak</td><td>Tanggal berdiri, sekretariat, kontak, email, media sosial (opsional).</td></tr>
      <tr><td>Susunan pengurus</td><td>Periode, ketua, sekretaris, bendahara. <b>Nomor WhatsApp pengurus tidak tampil di situs.</b></td></tr>
      <tr><td>Daftar atlet</td><td>Nama, kelas, poin, dan IOF ID (tertaut ke IOF World Ranking). Atlet Nonaktif tidak tampil.</td></tr>
      <tr><td>Tenaga ahli</td><td>Mapper, course planner, event adviser yang terhubung dengan klub.</td></tr>
      <tr><td>Tombol berbagi</td><td>Bagikan, WhatsApp, dan Salin tautan.</td></tr></table>
    ${await fig("pub-klub", "Contoh halaman profil klub di situs.")}
    ${await fig("pub-keanggotaan", "Direktori Keanggotaan: klub dikelompokkan per wilayah.")}` });

  S.push({ title: "Mengenal SISDAT", html: `
    <h3>Cara masuk</h3>
    <ol class="steps"><li>Buka <code>https://${SITE}/admin</code>.</li><li>Masukkan email dan kata sandi akun Pengurus Klub.</li><li>Setelah masuk pertama kali, segera <b>ganti kata sandi</b>: avatar di kanan atas → Ubah kata sandi (minimal 8 karakter, huruf dan angka).</li><li>Keluar (logout) setelah selesai, terutama di perangkat bersama.</li></ol>
    ${await fig("adm-login", "Halaman masuk SISDAT.")}
    <h3>Tampilan akun Pengurus Klub</h3>
    <p>Setelah masuk, Anda langsung melihat menu yang menjadi hak klub. Seluruh data otomatis tersaring ke klub Anda.</p>
    ${await fig("klb-dashboard", "Tampilan awal akun Pengurus Klub.")}
    <table class="grid"><tr><th style="width:28%">Area</th><th>Fungsi</th></tr>
      <tr><td>Menu samping</td><td>Klub saya, Rekap atlet, Pengajuan, Delegasi, Notifikasi, dan Panduan.</td></tr>
      <tr><td>Bilah atas</td><td>Pencarian cepat, lonceng notifikasi (angka oranye = belum dibaca), dan menu akun.</td></tr>
      <tr><td>Panduan</td><td>Panduan khusus Pengurus Klub beserta tanya jawab, selalu versi terbaru.</td></tr></table>
    ${await fig("klb-panduan", "Menu Panduan pada akun Pengurus Klub.")}` });

  S.push({ title: "Alur Pengajuan Klub", html: `
    <p>Prinsipnya: <b>klub mengajukan, cabang meninjau</b>. Anda menerima notifikasi untuk setiap keputusan.</p>
    <div class="flows">
      <div><h4>1. Atlet baru, ubah, atau hapus atlet</h4>${flow([["Pengurus Klub", "Klub saya → Ajukan atlet baru / Ajukan ubah / Ajukan hapus"], ["Pengurus Cabang", "Menu Persetujuan atlet: Setujui atau Tolak dengan alasan"], ["Hasil", "Bila disetujui, data langsung berlaku dan tampil di situs"]])}</div>
      <div><h4>2. Perubahan profil klub</h4>${flow([["Pengurus Klub", "Klub saya → Ubah profil klub (nama, logo, banner, kontak, pengurus)"], ["Pengurus Cabang", "Meninjau perubahan profil"], ["Hasil", "Halaman klub di situs diperbarui"]])}</div>
      <div><h4>3. Pengajuan umum</h4>${flow([["Pengurus Klub", "Pengajuan → Buat pengajuan + lampiran"], ["Pengurus Cabang", "Setujui, Minta perbaikan, atau Tolak"], ["Perbaikan", "Perbaiki & ajukan ulang bila diminta"]])}</div>
      <div><h4>4. Delegasi</h4>${flow([["Pengurus Provinsi", "Memasukkan atlet klub ke kategori lomba delegasi"], ["Pengurus Klub", "Menerima notifikasi, melihat di menu Delegasi"], ["Hasil lomba", "Notifikasi hasil: Finish, DNF, DSQ, atau DNS"]])}</div>
    </div>
    <h3>Status pengajuan</h3>
    <table class="grid"><tr><th style="width:28%">Status</th><th>Arti dan tindakan</th></tr>
      <tr><td>Menunggu</td><td>Belum ditinjau cabang. Masih bisa <b>dibatalkan</b> dari Riwayat pengajuan.</td></tr>
      <tr><td>Minta perbaikan</td><td>Baca catatan peninjau, perbaiki, lalu ajukan ulang.</td></tr>
      <tr><td>Disetujui</td><td>Perubahan berlaku. Pengajuan terkunci.</td></tr>
      <tr><td>Ditolak</td><td>Tidak diterapkan; alasan tercantum. Ajukan baru bila perlu.</td></tr></table>
    <p class="muted">Buka bagian <b>Pelacakan</b> pada pengajuan untuk melihat siapa yang meninjau dan kapan (WIB).</p>` });

  let mods = `<p>Panduan setiap menu yang tersedia untuk akun Pengurus Klub. Isinya sama dengan menu <b>Panduan</b> di SISDAT.</p>`;
  const groups: [string, string, string[]][] = [
    ["A", "Dasar penggunaan", ["navigasi", "notifikasi", "sandi"]],
    ["B", "Klub & atlet", ["klub-saya", "atlet", "delegasi"]],
    ["C", "Pengajuan", ["pengajuan"]],
    ["D", "Situs & jejak data", ["situs-publik", "pelacakan"]],
  ];
  for (const [k, title, ids] of groups) {
    mods += `<h3 class="grp">${k}. ${title}</h3>`;
    let i = 0;
    for (const id of ids.filter((x) => G[x] && has(G[x]))) mods += await moduleBlock(id, `${k}${++i}`);
  }
  S.push({ title: "Panduan Menu untuk Klub", html: mods });

  S.push(pick("Kartu Anggota FIDI"));
  S.push(pick("Keamanan & Privasi Data"));

  S.push({ title: "Agenda Rutin Pengurus Klub", html: `
    <table class="grid"><tr><th style="width:20%">Waktu</th><th>Kegiatan di SISDAT</th></tr>
      <tr><td><b>Setiap ada perubahan</b></td><td>Ajukan atlet baru, atlet yang keluar (hapus) atau berubah kelas, segera setelah terjadi.</td></tr>
      <tr><td><b>Setiap minggu</b></td><td>Cek notifikasi dan Riwayat pengajuan; tindak lanjuti yang berstatus Minta perbaikan.</td></tr>
      <tr><td><b>Setiap bulan</b></td><td>Pastikan foto, kelas, dan IOF ID atlet lengkap. Sampaikan kegiatan klub kepada Pengurus Cabang untuk dirangkum dalam laporan cabang.</td></tr>
      <tr><td><b>Pergantian pengurus</b></td><td>Ajukan Ubah profil klub: periode dan susunan pengurus baru. Bila pemegang akun berganti, hubungi Pengurus Cabang.</td></tr>
      <tr><td><b>Setiap tahun</b></td><td>Cetak ulang kartu FIDI atlet (berlaku sampai 31 Desember tahun berikutnya). Ajukan status Nonaktif untuk atlet yang sudah tidak aktif.</td></tr></table>
    <h3>Daftar periksa minggu pertama</h3>
    <div class="check"><ol>${["Masuk ke SISDAT dan ganti kata sandi.", "Baca menu Panduan untuk Pengurus Klub.", "Periksa profil klub; ajukan logo, banner, kontak, dan susunan pengurus bila belum lengkap.", "Ajukan seluruh atlet aktif klub (nama, jenis kelamin, kelas, foto, IOF ID bila ada).", "Pantau Riwayat pengajuan sampai disetujui Pengurus Cabang.", "Buka halaman klub di situs dan periksa tampilannya.", "Unduh dan cetak kartu FIDI atlet (skala 100%, ukuran CR80).", "Bagikan tautan halaman klub ke anggota dan calon anggota."].map((x) => `<li><span class="box"></span>${x}</li>`).join("")}</ol></div>
    <h3>Tips data atlet yang baik</h3>
    <ul><li>Foto persegi dengan wajah di tengah dan latar polos agar kartu FIDI tampil rapi.</li><li>Tulis nama lengkap sesuai identitas; nama panjang otomatis disingkat di sisi depan kartu.</li><li>Isi IOF ID hanya bila atlet sudah terdaftar di IOF; satu IOF ID untuk satu atlet.</li><li>Data diri (tanggal lahir, kontak, alamat, SI card) aman: tidak tampil di situs publik.</li></ul>` });

  S.push({ title: "Tanya Jawab", html: `<div class="faq">${FAQ.filter((f) => f.roles.includes("klub")).map((f) => `<div class="qa"><div class="q">${esc(f.q)}</div><div class="a">${esc(f.a)}</div></div>`).join("")}
    <div class="qa"><div class="q">Atlet yang saya ajukan belum tampil di situs?</div><div class="a">Atlet tampil setelah pengajuan disetujui Pengurus Cabang. Periksa statusnya di Riwayat pengajuan; bila lama tertunda, hubungi Pengurus Cabang wilayah Anda.</div></div>
    <div class="qa"><div class="q">Bisakah saya mengubah wilayah klub?</div><div class="a">Tidak. Wilayah dan status Terdaftar resmi hanya diubah oleh Pengurus Cabang.</div></div>
    <div class="qa"><div class="q">Apakah klub perlu membuat laporan?</div><div class="a">Tidak. Sampaikan kegiatan dan prestasi klub kepada Pengurus Cabang; laporan dirangkum dalam laporan cabang ke Pengurus Provinsi.</div></div></div>` });

  S.push(pick("Penutup"));
  return S;
}

/* ---------------- Tata letak ---------------- */
const MARGIN = { top: "22mm", bottom: "22mm", left: "22mm", right: "20mm" };
const FONT = `"Helvetica Neue",Helvetica,Arial,sans-serif`;
const CSS = `
  @page { size: A4; } * { box-sizing: border-box; } html, body { margin: 0; }
  body { font-family: ${FONT}; color: #1e293b; font-size: 10.2pt; line-height: 1.55; }
  p { margin: 0 0 2.6mm; } ul, ol { margin: 0 0 2.6mm; padding-left: 5mm; } li { margin: .7mm 0; }
  code { font-family: Menlo, monospace; font-size: 8.6pt; background: #f1f5f9; padding: .2mm 1.2mm; border-radius: 1mm; color: #0f172a; }
  .muted { color: #64748b; font-size: 9pt; }
  h2.sec { break-before: page; color: #080859; font-size: 19pt; letter-spacing: -.3pt; margin: 0 0 6mm; padding-bottom: 3mm; border-bottom: 2px solid #080859; }
  h2.sec .n { color: #f59e0b; margin-right: 3mm; } .mk { color: #fff; font-size: 1pt; }
  h2.title { color: #080859; font-size: 19pt; margin: 0 0 6mm; padding-bottom: 3mm; border-bottom: 2px solid #080859; }
  h3 { color: #080859; font-size: 12.5pt; margin: 6mm 0 2.5mm; break-after: avoid; }
  h3.grp { margin-top: 8mm; padding: 2mm 3mm; background: #080859; color: #fff; border-radius: 1.5mm; font-size: 11.5pt; }
  table.grid { width: 100%; border-collapse: collapse; font-size: 9.2pt; margin: 1mm 0 3mm; }
  table.grid th { background: #080859; color: #fff; text-align: left; padding: 2mm 2.6mm; font-weight: 600; }
  table.grid td { border-bottom: 1px solid #e2e8f0; padding: 2mm 2.6mm; vertical-align: top; } table.grid tr { break-inside: avoid; }
  table.grid tr:nth-child(even) td { background: #f8fafc; } table.grid.two td { width: 50%; }
  table.matrix th { text-align: center; } table.matrix th:first-child { text-align: left; } table.matrix td { padding: 1.3mm 2.6mm; }
  td.c { text-align: center; } .ok { color: #16a34a; font-weight: 800; } .no { color: #cbd5e1; } td.c small { display: block; font-size: 7pt; color: #64748b; line-height: 1.1; }
  .chip { display: inline-block; font-size: 7.6pt; font-weight: 700; padding: .5mm 2mm; border-radius: 10mm; margin: 0 1mm .6mm 0; white-space: nowrap; }
  .chip-superadmin { background: #080859; color: #fff; } .chip-admin { background: #dbeafe; color: #1e3a8a; } .chip-cabang { background: #fef3c7; color: #92400e; } .chip-klub { background: #dcfce7; color: #166534; }
  .fig { margin: 3mm 0 4mm; break-inside: avoid; } .fig img { width: 100%; display: block; border: 1px solid #e2e8f0; border-radius: 2mm; box-shadow: 0 1mm 3mm rgba(15,23,42,.08); }
  .fig figcaption { font-size: 8.3pt; color: #64748b; margin-top: 1.5mm; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; break-inside: avoid; } .pair .fig { margin: 2mm 0; }
  .pair.mob { grid-template-columns: 1fr 1fr; width: 110mm; margin: 0 auto; } .fig.mob img { border-radius: 4mm; }
  .hero-quote { font-size: 19pt; font-weight: 800; color: #080859; letter-spacing: -.4pt; padding: 4mm 6mm; margin: 0 0 4mm; background: linear-gradient(90deg,#fff7ed,#fff); border-left: 5px solid #f59e0b; border-radius: 2mm; }
  .hero-quote.sm { font-size: 16pt; margin: 6mm 0; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; margin: 3mm 0; } .card { border: 1px solid #e2e8f0; border-radius: 2.5mm; padding: 4mm 4.5mm; break-inside: avoid; }
  .card .k { font-weight: 800; color: #f59e0b; font-size: 12pt; margin-bottom: 1.5mm; } .card p { margin: 0; font-size: 9.6pt; }
  .flow { display: flex; align-items: stretch; gap: 1.5mm; margin: 3mm 0 4mm; break-inside: avoid; } .flow .node { flex: 1; border: 1px solid #cbd5e1; border-radius: 2mm; padding: 2.5mm; font-size: 8.4pt; line-height: 1.3; background: #fff; }
  .flow .node b { display: block; color: #080859; font-size: 9pt; margin-bottom: .8mm; } .flow .node span { color: #64748b; } .flow .arr { align-self: center; color: #f59e0b; font-weight: 800; font-size: 12pt; }
  .flow .node.hi { background: #080859; border-color: #080859; } .flow .node.hi b, .flow .node.hi span { color: #fff; } .flow .node.hi2 { background: #fff7ed; border-color: #f59e0b; }
  .flows { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; } .flows h4 { margin: 2mm 0 1mm; color: #080859; font-size: 10pt; } .flow.v { flex-direction: column; margin: 0; } .flow.v .arr { font-size: 10pt; line-height: 1; }
  .mod { border-top: 1px solid #e2e8f0; padding-top: 3mm; margin-top: 4mm; } .mod h4 { margin: 0 0 1.2mm; font-size: 11.5pt; color: #0f172a; display: flex; align-items: center; gap: 2.5mm; break-after: avoid; }
  .mod h4 .mn { background: #f59e0b; color: #fff; font-size: 8pt; border-radius: 1mm; padding: .5mm 1.6mm; } .mod h4 code { margin-left: auto; font-size: 7.8pt; font-weight: 400; }
  .who { font-size: 8.5pt; color: #64748b; margin-bottom: 2mm; break-after: avoid; } .who .note { margin-left: 1mm; }
  .lbl { font-size: 7.8pt; font-weight: 800; letter-spacing: .8pt; text-transform: uppercase; color: #94a3b8; margin: 2mm 0 1mm; break-after: avoid; }
  ol.steps { padding-left: 5.5mm; } ol.steps li { padding-left: 1mm; }
  .tips { background: #fffbeb; border: 1px solid #fde68a; border-radius: 2mm; padding: 2mm 3.5mm 1mm; margin: 2mm 0 3mm; font-size: 9pt; } .tips .lbl { color: #b45309; margin-top: 0; }
  .checks { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; } .check { border: 1px solid #e2e8f0; border-radius: 2.5mm; padding: 3mm 3.5mm; break-inside: avoid; }
  .check ol { list-style: none; padding: 0; margin: 2mm 0 0; font-size: 9.2pt; } .check li { display: flex; gap: 2mm; margin: 1.4mm 0; } .box { flex: none; width: 3.2mm; height: 3.2mm; border: 1.2px solid #94a3b8; border-radius: .6mm; margin-top: .8mm; }
  .faq .qa { border-bottom: 1px solid #e2e8f0; padding: 2.6mm 0; break-inside: avoid; } .faq .q { font-weight: 700; color: #080859; margin-bottom: 1mm; } .faq .a { font-size: 9.6pt; }
  .toc { list-style: none; padding: 0; margin: 0; } .toc li { display: flex; align-items: baseline; gap: 2mm; margin: 0 0 3.2mm; font-size: 11pt; }
  .toc .no { width: 8mm; color: #f59e0b; font-weight: 700; } .toc .dots { flex: 1; border-bottom: 1.5px dotted #94a3b8; transform: translateY(-1mm); } .toc .pg { min-width: 8mm; text-align: right; font-weight: 600; } .toc li.front { color: #475569; }
  .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; margin-top: 8mm; text-align: center; break-inside: avoid; } .sign .space { height: 20mm; } .sign .nm { font-weight: 700; text-decoration: underline; }
`;
const COVER_CSS = `@page { size: A4; margin: 0; } html, body { margin: 0; } body { font-family: ${FONT}; }
  .cover { box-sizing: border-box; width: 210mm; height: 297mm; background: #080859; color: #fff; padding: 26mm 24mm 22mm; position: relative; overflow: hidden; display: flex; flex-direction: column; }
  .cover svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .cover .bar { position: absolute; left: 24mm; top: 0; width: 18mm; height: 4mm; background: #f59e0b; }
  .cover .logo { position: relative; background: #fff; border-radius: 5mm; padding: 4mm 6mm; width: 62mm; } .cover .logo img { width: 100%; display: block; }
  .cover .badge { position: relative; margin-top: 34mm; display: inline-block; align-self: flex-start; font-size: 8.5pt; font-weight: 700; letter-spacing: 2pt; text-transform: uppercase; color: #f59e0b; border: 1px solid rgba(245,158,11,.6); border-radius: 10mm; padding: 1.5mm 4mm; }
  .cover h1 { position: relative; font-size: 38pt; line-height: 1.04; margin: 7mm 0 5mm; letter-spacing: -1pt; max-width: 112mm; }
  .cover h1 small { display: block; font-size: 22pt; font-weight: 600; color: rgba(255,255,255,.72); letter-spacing: -.3pt; margin-top: 2mm; }
  .cover .sub { position: relative; font-size: 12pt; color: rgba(255,255,255,.78); max-width: 100mm; line-height: 1.5; }
  .cover .pills { position: relative; display: flex; gap: 2mm; margin-top: 6mm; } .cover .pills span { font-size: 8.5pt; font-weight: 600; border: 1px solid rgba(255,255,255,.3); border-radius: 10mm; padding: 1.2mm 3.2mm; color: rgba(255,255,255,.85); }
  .cover .tag { position: relative; margin-top: 16mm; padding-left: 4mm; border-left: 3px solid #f59e0b; font-size: 25pt; line-height: 1.12; font-weight: 900; font-style: italic; letter-spacing: -.5pt; max-width: 100mm; } .cover .tag span { color: #f59e0b; }
  .cover .foot { position: relative; margin-top: auto; font-size: 9.5pt; color: rgba(255,255,255,.75); border-top: 1px solid rgba(255,255,255,.25); padding-top: 4mm; display: flex; justify-content: space-between; }
  .cover .conf { color: #f59e0b; font-weight: 700; }`;

/**
 * Seni sampul: kontur (elips konsentris; dua bukit yang rentang vertikalnya tidak bertumpuk sehingga garis tidak pernah bersilangan)
 * + lintasan orienteering magenta sesuai kaidah IOF: garis antarpos berhenti di tepi simbol, segitiga start menunjuk pos 1,
 * finish lingkaran ganda tanpa garis di dalamnya, nomor pos di sisi luar tikungan agar tidak menyentuh garis.
 */
function coverArt() {
  const M = "#e0287f", SW = 4.5;
  // Bukit 1 (kanan, di bawah lintasan): y 250..890. Bukit 2 (kiri bawah): y 930..1123.
  const hill1 = Array.from({ length: 8 }, (_, i) => `<ellipse cx="660" cy="570" rx="${70 + i * 52}" ry="${48 + i * 40}" fill="none" stroke="rgba(255,255,255,${i % 4 === 3 ? 0.11 : 0.06})" stroke-width="${i % 4 === 3 ? 2.4 : 1.6}"/>`).join("");
  const hill2 = Array.from({ length: 5 }, (_, i) => `<ellipse cx="120" cy="1110" rx="${70 + i * 46}" ry="${36 + i * 30}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="1.6"/>`).join("");

  const P: [number, number][] = [[648, 175], [548, 292], [684, 405], [588, 548], [698, 676], [562, 800], [656, 925]];
  const R = 21, SR = 34, FI = 17, FO = 27, GAP = 5;
  const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1]];
  const unit = (v: number[]) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  const rad = (i: number) => (i === 0 ? SR * 0.62 : i === P.length - 1 ? FO : R) + GAP;
  const legs = P.slice(1).map((b, k) => {
    const a = P[k], u = unit(sub(b, a));
    const x1 = a[0] + u[0] * rad(k), y1 = a[1] + u[1] * rad(k), x2 = b[0] - u[0] * rad(k + 1), y2 = b[1] - u[1] * rad(k + 1);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${M}" stroke-width="${SW}" stroke-linecap="round"/>`;
  }).join("");
  // Segitiga sama sisi berpusat di start, satu sudut menunjuk pos 1
  const [sx, sy] = P[0], d = unit(sub(P[1], P[0])), ang = Math.atan2(d[1], d[0]);
  const tri = [0, 1, 2].map((k) => { const t = ang + (k * 2 * Math.PI) / 3; return `${(sx + SR * Math.cos(t)).toFixed(1)},${(sy + SR * Math.sin(t)).toFixed(1)}`; }).join(" ");
  // Pos + nomor di arah bisektor luar tikungan
  const ctrls = P.slice(1, -1).map((c, k) => {
    const i = k + 1, uin = unit(sub(P[i - 1], c)), uout = unit(sub(P[i + 1], c));
    let b = [-(uin[0] + uout[0]), -(uin[1] + uout[1])]; b = Math.hypot(b[0], b[1]) < 1e-3 ? [-uin[1], uin[0]] : unit(b);
    const lx = c[0] + b[0] * (R + 22), ly = c[1] + b[1] * (R + 22);
    return `<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="none" stroke="${M}" stroke-width="${SW}"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="${M}" font-size="27" font-weight="700" font-family="Helvetica Neue, Helvetica, Arial" text-anchor="middle" dominant-baseline="central">${i}</text>`;
  }).join("");
  const [fx, fy] = P[P.length - 1];
  return `<svg viewBox="0 0 794 1123" preserveAspectRatio="xMidYMid slice">${hill1}${hill2}
    <g>${legs}<polygon points="${tri}" fill="none" stroke="${M}" stroke-width="${SW}" stroke-linejoin="round"/>${ctrls}
    <circle cx="${fx}" cy="${fy}" r="${FI}" fill="none" stroke="${M}" stroke-width="${SW}"/><circle cx="${fx}" cy="${fy}" r="${FO}" fill="none" stroke="${M}" stroke-width="${SW}"/></g></svg>`;
}

const cover = `<div class="cover">${coverArt()}<div class="bar"></div><div class="logo"><img src="${logo}"/></div>
  <div class="badge">${CABANG ? "Panduan Pengurus Cabang" : KLUB ? "Panduan Pengurus Klub" : "Bahan Sosialisasi Internal"}</div>
  <h1>${CABANG ? "SISDAT untuk Pengurus Cabang" : KLUB ? "SISDAT untuk Pengurus Klub" : "Website &amp; SISDAT"}<small>FONI DKI Jakarta</small></h1>
  <div class="sub">${CABANG ? "Bahan sosialisasi Website dan Sistem Data (SISDAT) khusus Pengurus Cabang: Jakarta Pusat, Utara, Barat, Selatan, Timur, dan Kepulauan Seribu." : KLUB ? "Bahan sosialisasi Website dan Sistem Data (SISDAT) khusus Pengurus Klub anggota FONI DKI Jakarta." : "Panduan pengenalan situs resmi dan Sistem Data (SISDAT) untuk Pengurus Provinsi, Pengurus Cabang, dan Pengurus Klub."}</div>
  <div class="pills">${(CABANG ? ["Klub & Atlet", "Persetujuan", "Laporan", "Kartu FIDI"] : KLUB ? ["Klub Saya", "Ajukan Atlet", "Kartu FIDI"] : ["Website Publik", "SISDAT", "Kartu FIDI"]).map((x) => `<span>${x}</span>`).join("")}</div>
  <div class="tag">Satu Peta,<br/><span>Seribu Sinergi</span></div>
  <div class="foot"><div>Federasi Orienteering Nasional Indonesia<br/>Pengurus Provinsi DKI Jakarta · Desember 2026</div><div class="conf">DOKUMEN INTERNAL<br/>Tidak untuk disebarluaskan</div></div></div>`;

const foreword = `<h2 class="title">Kata Pengantar</h2>
  <p>Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa. Seiring bertambahnya klub, atlet, tenaga ahli, dan kegiatan orienteering di DKI Jakarta, kebutuhan akan data yang rapi, mutakhir, dan mudah diakses menjadi semakin penting.</p>
  <p>FONI Pengurus Provinsi DKI Jakarta kini memiliki <b>situs resmi ${SITE}</b> dan <b>SISDAT (Sistem Data)</b>, panel kerja bersama bagi Pengurus Provinsi, Pengurus Cabang, dan Pengurus Klub. Dengan usungan <b>“${TAGLINE}”</b>, seluruh data organisasi kita kelola dalam satu wadah yang sama, dengan alur kerja yang berjenjang, transparan, dan tercatat.</p>
  ${KLUB ? `<p>Klub adalah ujung tombak pembinaan orienteering: di klublah atlet berlatih, tumbuh, dan berprestasi. Karena itu data klub dan atlet yang lengkap dan benar menjadi fondasi seluruh data organisasi.</p>
  <p>Dokumen ini disusun khusus bagi Pengurus Klub: menu yang tersedia, cara mengajukan atlet dan perubahan profil klub, alur persetujuan oleh Pengurus Cabang, kartu anggota FIDI, agenda rutin, serta ketentuan keamanan dan privasi data.</p>` : CABANG ? `<p>Pengurus Cabang adalah simpul utama sistem ini: penghubung antara klub-klub di wilayah dan Pengurus Provinsi. Kelengkapan data klub, atlet, tenaga ahli, dan peta di setiap wilayah sangat menentukan mutu data organisasi secara keseluruhan.</p>
  <p>Dokumen ini disusun khusus bagi Pengurus Cabang: tugas dan batas kewenangan, menu yang tersedia, alur kerja dengan klub dan provinsi, panduan setiap menu beserta tampilan layar akun cabang, kartu anggota FIDI, agenda rutin, serta ketentuan keamanan dan privasi data.</p>` : `<p>Dokumen ini disusun sebagai bahan sosialisasi internal: memperkenalkan halaman-halaman situs, menjelaskan peran dan hak akses, alur kerja, panduan setiap menu, kartu anggota FIDI, serta ketentuan keamanan dan privasi data. Kami berharap seluruh pengurus dapat menggunakannya sebagai pegangan dalam memulai dan menjalankan sistem ini.</p>`}
  <p>Kami mengucapkan terima kasih kepada seluruh pengurus, klub, atlet, dan tenaga ahli atas dukungan dan partisipasinya. Mari bersama mengisi peta ini dengan data yang lengkap dan sinergi yang kuat.</p>
  <p style="margin-top:6mm">Jakarta, Desember 2026<br/>FONI Pengurus Provinsi DKI Jakarta</p>
  <div class="sign"><div>Ketua Umum<div class="space"></div><div class="nm">${SIGN.chair}</div></div><div>Sekretaris Umum<div class="space"></div><div class="nm">${SIGN.secretary}</div></div></div>`;

function body(secs: Sec[], pages: (number | null)[]) {
  const toc = `<h2 class="title" style="break-before:page">Daftar Isi</h2><ol class="toc"><li class="front"><span class="no"></span><span>Kata Pengantar</span><span class="dots"></span><span class="pg">2</span></li>
    ${secs.map((s, i) => `<li><span class="no">${i + 1}.</span><span>${s.title}</span><span class="dots"></span><span class="pg">${pages[i] ?? "00"}</span></li>`).join("")}</ol>`;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"/><style>${CSS}</style></head><body>${foreword}${toc}
    ${secs.map((s, i) => `<h2 class="sec"><span class="n">${i + 1}.</span>${s.title}<span class="mk">[[S${i + 1}]]</span></h2>${s.html}`).join("")}</body></html>`;
}
function findMarkers(pdf: string, n: number): number[] {
  const py = `import sys,json
from pypdf import PdfReader
r=PdfReader(sys.argv[1]); n=int(sys.argv[2]); t=[(p.extract_text() or "").replace(" ","") for p in r.pages]
print(json.dumps([next((i+1 for i,x in enumerate(t) if "[[S%d]]"%k in x),0) for k in range(1,n+1)]))`;
  return JSON.parse(execFileSync("python3", ["-c", py, pdf, String(n)], { encoding: "utf8" }));
}

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.BIN, headless: true });
const render = async (html: string, path: string, margin: boolean) => {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  await page.pdf({ path, format: "A4", printBackground: true, ...(margin ? { margin: MARGIN } : { preferCSSPageSize: true }) });
  await page.close();
};

const secs = CABANG ? await sectionsCabang() : KLUB ? await sectionsKlub() : await sections();
const tmpCover = `${OUT}/.cover.pdf`, tmpBody = `${OUT}/.body.pdf`;
await render(`<!doctype html><html><head><meta charset="utf-8"/><style>${COVER_CSS}</style></head><body>${cover}</body></html>`, tmpCover, false);
await render(body(secs, secs.map(() => null)), tmpBody, true);
const found = findMarkers(tmpBody, secs.length).map((n) => (n ? n + 1 : null));
await render(body(secs, found), tmpBody, true);

const out = await PDFDocument.create();
for (const src of [tmpCover, tmpBody]) {
  const d = await PDFDocument.load(readFileSync(src));
  (await out.copyPages(d, d.getPageIndices())).forEach((pg) => out.addPage(pg));
}
const font = await out.embedFont(StandardFonts.Helvetica);
const total = out.getPageCount(), mm = 72 / 25.4, grey = rgb(0.39, 0.45, 0.55);
out.getPages().forEach((pg, i) => {
  if (i === 0) return;
  const { width } = pg.getSize(), y = 11 * mm, left = 22 * mm, right = width - 20 * mm;
  pg.drawLine({ start: { x: left, y: y + 9 }, end: { x: right, y: y + 9 }, thickness: 0.5, color: rgb(0.85, 0.87, 0.9) });
  pg.drawText(`${CABANG ? "Panduan Pengurus Cabang - SISDAT" : KLUB ? "Panduan Pengurus Klub - SISDAT" : "Sosialisasi Website & SISDAT"} - FONI Pengprov DKI Jakarta - Satu Peta, Seribu Sinergi - INTERNAL`, { x: left, y, size: 7.2, font, color: grey });
  const label = `Halaman ${i + 1} dari ${total}`, w = font.widthOfTextAtSize(label, 7.2);
  pg.drawText(label, { x: right - w, y, size: 7.2, font, color: grey });
});
out.setTitle(CABANG ? "Panduan SISDAT untuk Pengurus Cabang FONI DKI Jakarta" : KLUB ? "Panduan SISDAT untuk Pengurus Klub FONI DKI Jakarta" : "Sosialisasi Website & SISDAT FONI DKI Jakarta"); out.setAuthor("FONI Pengurus Provinsi DKI Jakarta"); out.setSubject(TAGLINE);
writeFileSync(`${OUT}/${FILE}.pdf`, await out.save());
unlinkSync(tmpCover); unlinkSync(tmpBody);
await browser.close();
console.log(`${OUT}/${FILE}.pdf`, `${total} hal`, `${Math.round(statSync(`${OUT}/${FILE}.pdf`).size / 1024)} KB`, "| daftar isi:", found.join(","));
