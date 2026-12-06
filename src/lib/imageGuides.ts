/**
 * Panduan ukuran gambar unggahan, disesuaikan dengan cara gambar tampil di situs:
 *  - Banner klub: selebar layar, tinggi 176 px (ponsel) / 256 px (desktop), dipotong dari tengah (object-cover);
 *    logo klub menutupi pojok kiri bawah. Rasio tampil ±2,2:1 (ponsel) s.d. ±5,6:1 (desktop lebar).
 *  - Logo klub: kotak 112 px, sudut membulat, latar putih, gambar utuh (object-contain).
 *  - Foto atlet/tenaga ahli: dipotong lingkaran (avatar, kartu FIDI).
 *  - Sampul berita: 16:9 di halaman berita & artikel; kotak (1:1) di daftar versi ponsel.
 *  - Gambar event: kartu ±1,7:1 di daftar, ±2,8:1 (tinggi 320 px) di halaman event; dipotong dari tengah.
 *  - Gambar peta: kartu ±1,9:1 (dipotong), utuh saat diperbesar.
 *  - Banner pengumuman: selebar kartu, tinggi 144–176 px (±3:1), dipotong dari tengah.
 *  - Logo mitra: utuh, tinggi 56–64 px, lebar maks 160 px (logo mendatar ±3:1 paling pas).
 *  - Slide beranda: 21:9 di desktop, 4:3 di ponsel, dipotong dari tengah.
 *  - Galeri & hasil lomba: pratinjau 4:3 (dipotong), utuh saat dibuka.
 */
export type GuideKind =
  | "banner" | "logo" | "foto"
  | "berita" | "event" | "peta" | "pengumuman" | "mitra" | "hero"
  | "galeri" | "hasil" | "artikel" | "dokumen";

export type ImageGuide = {
  title: string;
  ideal: string;
  /** Minimal [lebar, tinggi] px; atau null bila memakai minLong. */
  min: [number, number] | null;
  /** Minimal sisi terpanjang (untuk gambar yang boleh tegak maupun mendatar). */
  minLong?: number;
  /** Rasio lebar:tinggi yang dianjurkan; null = bebas (tidak dipotong). */
  ratio: number | null;
  ratioLabel?: string;
  format: string;
  tips: string[];
};

export const IMAGE_GUIDES: Record<GuideKind, ImageGuide> = {
  banner: {
    title: "Banner klub",
    ideal: "2400 × 600 px (rasio 4:1)",
    min: [1600, 400],
    ratio: 4, ratioLabel: "4:1",
    format: "JPG atau WebP, idealnya di bawah 1 MB (maks 5 MB)",
    tips: [
      "Letakkan objek penting di tengah (area aman bergaris). Tepi kiri-kanan terpotong di ponsel, tepi atas-bawah terpotong di layar lebar.",
      "Pojok kiri bawah tertutup logo klub; hindari teks atau wajah di sana.",
      "Gunakan foto pemandangan, kegiatan, atau pola; hindari teks kecil karena bagian bawah banner digelapkan.",
    ],
  },
  logo: {
    title: "Logo klub",
    ideal: "512 × 512 px (persegi 1:1)",
    min: [256, 256],
    ratio: 1, ratioLabel: "1:1",
    format: "PNG berlatar transparan atau SVG (maks 5 MB)",
    tips: [
      "Logo utuh di tengah dengan sedikit ruang kosong di sekelilingnya; tampil di kotak putih bersudut membulat.",
      "Logo juga dipakai untuk pratinjau tautan WhatsApp dan media sosial.",
    ],
  },
  foto: {
    title: "Foto profil",
    ideal: "600 × 600 px (persegi 1:1)",
    min: [300, 300],
    ratio: 1, ratioLabel: "1:1",
    format: "JPG atau PNG (maks 5 MB)",
    tips: [
      "Foto dipotong bulat: wajah di tengah, sisakan sedikit ruang di atas kepala, bahu terlihat.",
      "Latar polos dan pencahayaan terang agar jelas di kartu anggota FIDI.",
    ],
  },
  berita: {
    title: "Gambar sampul berita",
    ideal: "1600 × 900 px (mendatar 16:9)",
    min: [1200, 675],
    ratio: 16 / 9, ratioLabel: "16:9",
    format: "JPG atau WebP (maks 5 MB, otomatis diperkecil)",
    tips: [
      "Tampil 16:9 di halaman berita dan artikel; di daftar berita versi ponsel dipotong menjadi kotak dari tengah, jadi letakkan objek utama di tengah.",
      "Gambar juga dipakai untuk pratinjau tautan WhatsApp dan media sosial.",
      "Hindari gambar berisi teks kecil atau poster tegak; bagian atas-bawah akan terpotong.",
    ],
  },
  event: {
    title: "Gambar event",
    ideal: "1600 × 900 px (mendatar 16:9)",
    min: [1200, 675],
    ratio: 16 / 9, ratioLabel: "16:9",
    format: "JPG atau WebP (maks 5 MB, otomatis diperkecil)",
    tips: [
      "Di halaman event gambar tampil lebih pipih (±2,8:1), jadi bagian atas dan bawah terpotong; jaga objek dan tulisan penting di area aman bergaris.",
      "Poster tegak akan banyak terpotong. Unggah versi mendatar di sini, lalu lampirkan poster lengkap di Dokumen event.",
      "Bagian bawah kartu event digelapkan; hindari tulisan kecil di sana.",
    ],
  },
  peta: {
    title: "Gambar peta",
    ideal: "Sisi terpanjang 2000–3000 px (tegak atau mendatar)",
    min: null, minLong: 1600,
    ratio: null,
    format: "JPG atau PNG (maks 5 MB)",
    tips: [
      "Kartu peta menampilkan bagian tengah (dipotong ±1,9:1); peta utuh tampil saat diperbesar.",
      "Gunakan hasil ekspor peta (OCAD/OOM) atau pindaian rata dan tajam, bukan foto miring dari kertas.",
      "Pastikan legenda, skala, dan arah utara terbaca saat diperbesar.",
    ],
  },
  pengumuman: {
    title: "Gambar banner pengumuman",
    ideal: "1500 × 500 px (mendatar 3:1)",
    min: [1200, 400],
    ratio: 3, ratioLabel: "3:1",
    format: "JPG, PNG, atau WebP (maks 5 MB)",
    tips: [
      "Tampil selebar kartu pengumuman dengan tinggi tetap, dipotong dari tengah.",
      "Hindari teks di gambar; tulis isi pengumuman di kolom judul dan isi.",
    ],
  },
  mitra: {
    title: "Logo mitra",
    ideal: "600 × 200 px (logo mendatar ±3:1)",
    min: [300, 100],
    ratio: null,
    format: "PNG berlatar transparan atau SVG (maks 5 MB)",
    tips: [
      "Logo tampil utuh setinggi ±60 px dan lebar maks 160 px; logo mendatar terlihat paling besar dan jelas.",
      "Pangkas ruang kosong di sekitar logo agar tidak tampak kecil.",
      "Hindari logo berlatar warna penuh; latar kartu putih.",
    ],
  },
  hero: {
    title: "Gambar slide beranda",
    ideal: "2400 × 1030 px (mendatar 21:9)",
    min: [1920, 820],
    ratio: 21 / 9, ratioLabel: "21:9",
    format: "JPG atau WebP (maks 5 MB, otomatis diperkecil)",
    tips: [
      "Di desktop tampil 21:9; di ponsel dipotong menjadi 4:3 dari tengah. Jaga objek utama di area aman bergaris.",
      "Gunakan foto kegiatan yang terang dan tajam; hindari teks di gambar.",
    ],
  },
  galeri: {
    title: "Foto galeri",
    ideal: "Mendatar 4:3 atau 3:2, sisi terpanjang ±2000 px",
    min: null, minLong: 1200,
    ratio: null,
    format: "JPG, PNG, atau WebP (maks 25 MB, otomatis diperkecil ke 2000 px)",
    tips: [
      "Pratinjau galeri dipotong 4:3 dari tengah; foto utuh tampil saat dibuka.",
      "Jadikan sampul foto yang paling mewakili kegiatan.",
      "Pilih foto yang tajam dan tidak buram; hapus foto yang mirip agar album ringkas.",
    ],
  },
  hasil: {
    title: "Gambar hasil lomba",
    ideal: "Tangkapan layar atau foto mendatar, sisi terpanjang ±1600 px",
    min: null, minLong: 1000,
    ratio: null,
    format: "JPG atau PNG (maks 2 MB per berkas, otomatis dikompres)",
    tips: [
      "Pratinjau dipotong 4:3; gambar utuh tampil saat dibuka.",
      "Untuk tabel hasil, lebih baik unggah PDF atau CSV/Excel agar teks terbaca dan bisa dicari.",
    ],
  },
  artikel: {
    title: "Gambar di isi artikel",
    ideal: "Sisi terpanjang 1600–2000 px (tegak atau mendatar)",
    min: null, minLong: 1000,
    ratio: null,
    format: "JPG, PNG, atau WebP (maks 20 gambar, otomatis diperkecil)",
    tips: [
      "Tata letak Otomatis menyusun foto mendatar dan tegak berdampingan tanpa dipotong.",
      "Tata letak 2 atau 3 kolom memotong setiap foto menjadi 4:3; letakkan objek di tengah.",
    ],
  },
  dokumen: {
    title: "Foto/pindaian dokumen",
    ideal: "Tegak seperti kertas A4, sisi terpanjang ±1600 px",
    min: null, minLong: 1000,
    ratio: null,
    format: "PDF disarankan; JPG/PNG boleh (maks 1,5 MB per berkas)",
    tips: [
      "Foto dari atas dengan cahaya terang, seluruh halaman terlihat, tanpa bayangan tangan.",
      "Dokumen beberapa halaman lebih baik digabung menjadi satu PDF.",
    ],
  },
};

/** Peringatan (tidak memblokir) bila gambar terlalu kecil atau rasionya jauh dari panduan. */
export function guideWarning(kind: GuideKind, w: number, h: number): string | null {
  const g = IMAGE_GUIDES[kind];
  const out: string[] = [];
  if (g.min && (w < g.min[0] || h < g.min[1])) out.push(`Gambar ${w} × ${h} px lebih kecil dari minimal ${g.min[0]} × ${g.min[1]} px, bisa tampak buram.`);
  if (g.minLong && Math.max(w, h) < g.minLong) out.push(`Gambar ${w} × ${h} px cukup kecil (sisi terpanjang disarankan minimal ${g.minLong} px), bisa tampak buram.`);
  if (g.ratio) {
    const r = w / h;
    if (Math.abs(r - g.ratio) / g.ratio > 0.25) {
      out.push(`Rasio ${w} × ${h} px berbeda dari ${g.ratioLabel ?? g.ratio.toFixed(1)}; bagian ${r < g.ratio ? "atas dan bawah" : "kiri dan kanan"} akan banyak terpotong.`);
    }
  }
  return out.length ? out.join(" ") : null;
}
