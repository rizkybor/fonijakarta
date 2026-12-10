/**
 * Deret logo untuk materi Pra Seleksi I (feed & poster): Dispora DKI, KORMI, FONI DKI, FORNAS IX 2027.
 * Logo FORNAS IX bersifat opsional: taruh berkasnya di assets/promo/praseleksi-fornas/logo-fornas-ix.(png|jpg|svg)
 * maka otomatis ikut; bila belum ada, deret berisi 3 logo.
 */
import sharp, { type Sharp } from "sharp";
import { existsSync } from "node:fs";

const FORNAS = ["png", "jpg", "jpeg", "svg", "webp"].map((e) => `assets/promo/praseleksi-fornas/logo-fornas-ix.${e}`).find(existsSync);

type Logo = { uri: string; ratio: number; name: string; scale: number };
/** Jadikan piksel nyaris putih transparan (untuk logo berlatar putih). */
async function knockWhite(buf: Buffer) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) { const m = Math.min(data[i], data[i + 1], data[i + 2]); if (m > 240) data[i + 3] = 0; else if (m > 210) data[i + 3] = Math.min(data[i + 3], Math.round((255 * (240 - m)) / 30)); }
  return sharp(data, { raw: info }).png().toBuffer();
}
async function load(name: string, src: string | Sharp, o: { white?: boolean; scale?: number } = {}): Promise<Logo> {
  const img = typeof src === "string" ? sharp(src, { density: 400 }) : src;
  let buf = await img.trim({ threshold: 12 }).resize({ height: 300, withoutEnlargement: false }).png().toBuffer();
  if (o.white) buf = await knockWhite(buf);
  const m = await sharp(buf).metadata();
  return { name, uri: `data:image/png;base64,${buf.toString("base64")}`, ratio: (m.width ?? 1) / (m.height ?? 1), scale: o.scale ?? 1 };
}

export const LOGOS: Logo[] = [
  await load("Dispora DKI Jakarta", "public/logo/supported-logo-dispora.svg", { white: true }),
  await load("KORMI", "public/logo/supported-logo-kormi.svg"),
  await load("FONI DKI Jakarta", sharp(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).png().toBuffer())),
  ...(FORNAS ? [await load("FORNAS IX 2027", FORNAS, { scale: 1.5 })] : []),
];
export const HAS_FORNAS = Boolean(FORNAS);

/** Deret logo rata tengah di (cx, y); tinggi tiap logo `h`, lebar dibatasi `maxW`, pemisah garis tipis. */
export function logoRow(cx: number, y: number, h: number, gap: number, maxW = h * 3.2, sep = "#d2d2d7") {
  const items = LOGOS.map((l) => { const w = Math.min(h * l.scale * l.ratio, maxW); return { ...l, w, hh: w / l.ratio }; });
  const total = items.reduce((s, i) => s + i.w, 0) + gap * (items.length - 1);
  let x = cx - total / 2;
  return items.map((it, i) => {
    const out = `${i ? `<rect x="${x - gap / 2 - 1}" y="${y + h * 0.1}" width="2" height="${h * 0.8}" fill="${sep}"/>` : ""}<image href="${it.uri}" x="${x}" y="${y + (h - it.hh) / 2}" width="${it.w}" height="${it.hh}"/>`;
    x += it.w + gap;
    return out;
  }).join("");
}

/** Logo tuan rumah lokasi: Universitas Budi Luhur (logo persegi berwarna dengan teks). */
const BLU_LOGO = await load("Universitas Budi Luhur", "public/logo/supported-logo-budiluhur.png", { white: true });
/** Logo Budi Luhur berukuran tinggi `h` di (x, y). `plate` = latar putih membulat (untuk latar gelap). */
export function bluLogo(x: number, y: number, h: number, plate = false) {
  const w = h * BLU_LOGO.ratio, pad = h * 0.12;
  return `${plate ? `<rect x="${x - pad}" y="${y - pad}" width="${w + pad * 2}" height="${h + pad * 2}" rx="${h * 0.14}" fill="#fff"/>` : ""}<image href="${BLU_LOGO.uri}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}
export const BLU_RATIO = BLU_LOGO.ratio;
