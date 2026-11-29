/**
 * Wordmark "fidi" (FONI DKI Identity): huruf geometris kecil, dua titik "i" berwarna oranye.
 * Sistem koordinat 0..WORDMARK_W × 0..WORDMARK_H, sumbu y ke bawah (SVG). Dipakai di SVG web dan PDF (pdf-lib drawSvgPath).
 */
export const WORDMARK_W = 206;
export const WORDMARK_H = 100;

const S = 18;            // tebal goresan
const X = 62;            // x-height (tinggi i, d bowl)
const BASE = 100;        // garis dasar (y)
const TOP = BASE - X;    // puncak x-height

// f: batang + lengkung atas ke kanan + palang
const f = [
  `M 12 ${BASE} V 44 A 32 32 0 0 1 44 12 H 58 V ${12 + S} H 44 A 14 14 0 0 0 30 44 V ${BASE} Z`,
  `M 2 ${TOP} H 50 V ${TOP + S} H 2 Z`,
].join(" ");
// i: batang (titik digambar terpisah agar bisa oranye)
const iStem = (x: number) => `M ${x} ${TOP} H ${x + S} V ${BASE} H ${x} Z`;
const iDot = (x: number) => ({ cx: x + S / 2, cy: TOP - 20, r: 10 });
// d: bowl cincin (arah luar searah jarum jam, dalam berlawanan agar berlubang pada nonzero) + batang kanan penuh
const dBowl = (x: number) => {
  const r = X / 2, cx = x + r, cy = BASE - r, ri = r - S;
  return `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z M ${cx - ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx + ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx - ri} ${cy} Z`;
};
const dStem = (x: number) => `M ${x + X - S} 0 H ${x + X} V ${BASE} H ${x + X - S} Z`;

const I1 = 72, D = 102, I2 = 178;
/** Path utama (warna utama, isi nonzero). */
export const WORDMARK_PATHS: string[] = [f, iStem(I1), dBowl(D), dStem(D), iStem(I2)];
/** Titik "i" (warna aksen). */
export const WORDMARK_DOTS = [iDot(I1), iDot(I2)];
