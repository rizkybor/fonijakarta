import "server-only";

import sharp from "sharp";

/**
 * Susun gambar berderet di isi berita menjadi galeri agar tidak memanjang ke bawah.
 * Unit = <img> tingkat atas + keterangan "Sumber: …" opsional di bawahnya (dari editor).
 * Tata letak grup = data-layout pertama yang diatur di grup (manual), selain itu otomatis:
 *  - 1 gambar: landscape/persegi lebar penuh, portrait di tengah (lebih sempit)
 *  - >1 gambar: baris rata (justified) — lebar tiap gambar sebanding rasionya, tinggi satu baris sama,
 *    sehingga landscape & portrait bisa berdampingan tanpa terpotong
 * Manual: full (penuh, bertumpuk) | 2 | 3 (kolom seragam, dipotong rapi 4:3)
 */
type Unit = { src: string; alt: string; w: number | null; h: number | null; layout: string | null; caption: string };

const UNIT_RE = /<img\b[^>]*>(?:<p><em>Sumber:[\s\S]*?<\/p>)?/g;
const GROUP_RE = /(?:<img\b[^>]*>(?:<p><em>Sumber:[\s\S]*?<\/p>)?)+/g;
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"))?.[1] ?? null;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const dimCache = new Map<string, [number, number] | null>();
/** Ukuran gambar lama yang belum menyimpan width/height (dibaca sekali, di-cache). */
async function probe(src: string): Promise<[number, number] | null> {
  if (dimCache.has(src)) return dimCache.get(src)!;
  let out: [number, number] | null = null;
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(4000), next: { revalidate: 86400 } });
    if (res.ok) { const m = await sharp(Buffer.from(await res.arrayBuffer()), { failOn: "none" }).metadata(); if (m.width && m.height) out = [m.width, m.height]; }
  } catch { /* abaikan: tata letak memakai rasio bawaan */ }
  dimCache.set(src, out);
  return out;
}

function parseUnits(groupHtml: string): Unit[] {
  return [...groupHtml.matchAll(UNIT_RE)].map((m) => {
    const html = m[0];
    const img = html.match(/<img\b[^>]*>/)![0];
    const w = Number(attr(img, "width")) || null, h = Number(attr(img, "height")) || null;
    const caption = html.slice(img.length);
    return { src: unesc(attr(img, "src") ?? ""), alt: unesc(attr(img, "alt") ?? ""), w, h, layout: attr(img, "data-layout"), caption };
  }).filter((u) => /^https?:\/\//i.test(u.src));
}

const ratioOf = (u: Unit) => (u.w && u.h ? u.w / u.h : 1.5);

function figure(u: Unit, extra: { cls?: string; style?: string; imgCls?: string } = {}) {
  const cap = u.caption ? u.caption.replace(/^<p>/, '<figcaption class="art-cap">').replace(/<\/p>$/, "</figcaption>") : "";
  const dims = u.w && u.h ? ` width="${u.w}" height="${u.h}"` : "";
  return `<figure class="art-fig ${extra.cls ?? ""}"${extra.style ? ` style="${extra.style}"` : ""}><img src="${esc(u.src)}" alt="${esc(u.alt)}"${dims} loading="lazy" decoding="async" class="${extra.imgCls ?? ""}">${cap}</figure>`;
}

/** Baris rata: kelompokkan gambar per baris berdasarkan jumlah rasio (portrait boleh lebih banyak per baris). */
function justified(units: Unit[], target: number, maxLandscape: number, maxPortrait: number, cls: string) {
  const rows: Unit[][] = []; let row: Unit[] = []; let sum = 0;
  for (const u of units) {
    row.push(u); sum += ratioOf(u);
    const maxItems = row.every((x) => ratioOf(x) < 0.9) ? maxPortrait : maxLandscape;
    if (sum >= target || row.length >= maxItems) { rows.push(row); row = []; sum = 0; }
  }
  if (row.length) {
    // Sisa satu gambar di akhir: gabungkan ke baris sebelumnya bila masih wajar, supaya tidak ada gambar raksasa sendirian
    if (row.length === 1 && rows.length && rows[rows.length - 1].length < maxLandscape) rows[rows.length - 1].push(row[0]);
    else rows.push(row);
  }
  return `<div class="art-gallery art-justified ${cls}">${rows.map((r) => `<div class="art-row">${r.map((u) => {
    const ar = ratioOf(u).toFixed(4);
    return figure(u, { style: `flex:${ar} 1 0%`, imgCls: "art-img-fill", cls: "art-cell" }).replace('class="art-img-fill"', `class="art-img-fill" style="aspect-ratio:${ar}"`);
  }).join("")}</div>`).join("")}</div>`;
}

function single(u: Unit) {
  const portrait = ratioOf(u) < 0.9;
  return `<div class="art-gallery art-single${portrait ? " art-portrait" : ""}">${figure(u)}</div>`;
}

export async function layoutArticleImages(html: string): Promise<string> {
  if (!html || !html.includes("<img")) return html;
  const groups = [...html.matchAll(GROUP_RE)];
  if (!groups.length) return html;
  // Unit per grup (data-layout tiap grup terpisah, walau gambar yang sama dipakai di beberapa grup)
  const parsed = groups.map((g) => parseUnits(g[0]));
  // Lengkapi ukuran gambar lama yang belum punya width/height (dibaca sekali per URL lewat cache probe)
  await Promise.all(parsed.flat().filter((u) => !(u.w && u.h)).map(async (u) => { const d = await probe(u.src); if (d) [u.w, u.h] = d; }));

  let out = ""; let last = 0;
  for (const [gi, g] of groups.entries()) {
    const units = parsed[gi];
    if (!units.length) continue;
    const layout = units.find((u) => u.layout && u.layout !== "auto")?.layout ?? "auto";
    let block: string;
    if (layout === "full") block = `<div class="art-gallery art-full">${units.map((u) => figure(u)).join("")}</div>`;
    else if (layout === "2" || layout === "3") block = `<div class="art-gallery art-grid art-grid-${layout}">${units.map((u) => figure(u, { imgCls: "art-img-crop" })).join("")}</div>`;
    // Baris rata: versi desktop (≤3–4 per baris) dan ponsel (≤2–3 per baris); yang tersembunyi tidak diunduh (lazy)
    else block = units.length === 1 ? single(units[0]) : justified(units, 2.6, 3, 4, "art-desk") + justified(units, 1.1, 2, 2, "art-mob");
    out += html.slice(last, g.index) + block;
    last = (g.index ?? 0) + g[0].length;
  }
  return out + html.slice(last);
}
