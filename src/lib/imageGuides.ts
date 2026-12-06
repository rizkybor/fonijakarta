/**
 * Panduan ukuran gambar unggahan, disesuaikan dengan cara gambar tampil di situs:
 *  - Banner klub: selebar layar, tinggi 176 px (ponsel) / 256 px (desktop), dipotong dari tengah (object-cover);
 *    logo klub menutupi pojok kiri bawah. Rasio tampil ±2,2:1 (ponsel) s.d. ±5,6:1 (desktop lebar).
 *  - Logo klub: kotak 112 px, sudut membulat, latar putih, gambar utuh (object-contain).
 *  - Foto atlet/tenaga ahli: dipotong lingkaran (avatar, kartu FIDI).
 */
export type GuideKind = "banner" | "logo" | "foto";

export const IMAGE_GUIDES: Record<GuideKind, { title: string; ideal: string; min: [number, number]; ratio: number; format: string; tips: string[] }> = {
  banner: {
    title: "Banner klub",
    ideal: "2400 × 600 px (rasio 4:1)",
    min: [1600, 400],
    ratio: 4,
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
    ratio: 1,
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
    ratio: 1,
    format: "JPG atau PNG (maks 5 MB)",
    tips: [
      "Foto dipotong bulat: wajah di tengah, sisakan sedikit ruang di atas kepala, bahu terlihat.",
      "Latar polos dan pencahayaan terang agar jelas di kartu anggota FIDI.",
    ],
  },
};

/** Peringatan (tidak memblokir) bila gambar terlalu kecil atau rasionya jauh dari panduan. */
export function guideWarning(kind: GuideKind, w: number, h: number): string | null {
  const g = IMAGE_GUIDES[kind];
  const out: string[] = [];
  if (w < g.min[0] || h < g.min[1]) out.push(`Gambar ${w} × ${h} px lebih kecil dari minimal ${g.min[0]} × ${g.min[1]} px, bisa tampak buram.`);
  const r = w / h;
  if (Math.abs(r - g.ratio) / g.ratio > 0.25) {
    out.push(kind === "banner"
      ? `Rasio ${r.toFixed(1)}:1 berbeda dari 4:1; bagian ${r < g.ratio ? "atas dan bawah" : "kiri dan kanan"} akan banyak terpotong.`
      : `Gambar tidak persegi (${w} × ${h} px); bagian ${r > 1 ? "kiri dan kanan" : "atas dan bawah"} akan terpotong.`);
  }
  return out.length ? out.join(" ") : null;
}
