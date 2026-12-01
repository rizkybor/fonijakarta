import { ImageResponse } from "next/og";
import { supabase } from "@/lib/supabase";
import { SITE_URL } from "@/lib/site";
import { SECTIONS, SECTION_KEYS, type SectionKey } from "@/lib/pageMeta";
import { fetchRegionSettings } from "@/lib/siteSettings";
import { topoLines } from "@/lib/topo";

/** Gambar Open Graph (1200×630) untuk halaman indeks: /keanggotaan, /maps, /events, /berita, /profil. */
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => SECTION_KEYS.map((section) => ({ section }));

const W = 1200, H = 630;
const MAGENTA = "#e0399b";
const CACHE = { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" };

const fmt = (n: number) => n.toLocaleString("id-ID");

/** Geist Regular + ExtraBold dari Google Fonts, subset huruf yang dipakai saja (kecil). Gagal → font bawaan. */
async function geist(text: string) {
  const load = async (weight: 400 | 800) => {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Geist:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) throw new Error("font");
    return { name: "Geist", data: await (await fetch(src)).arrayBuffer(), weight, style: "normal" as const };
  };
  try {
    return await Promise.all([load(400), load(800)]);
  } catch {
    return [];
  }
}

/** Angka ringkas per halaman; kosong bila query gagal (gambar tetap dibuat). */
async function stats(key: SectionKey): Promise<string[]> {
  try {
    if (key === "keanggotaan") {
      const regions = (await fetchRegionSettings(supabase)).keanggotaan;
      const [k, s] = await Promise.all([
        supabase.from("klub").select("region, athletes(count)").in("region", regions),
        supabase.from("sdm_tersertifikasi").select("id", { count: "exact", head: true }).in("region", regions),
      ]);
      const clubs = (k.data ?? []) as { athletes: { count: number }[] }[];
      const athletes = clubs.reduce((a, c) => a + (c.athletes?.[0]?.count ?? 0), 0);
      return [[clubs.length, "klub"], [athletes, "atlet"], [s.count ?? 0, "tenaga ahli"]].filter(([n]) => Number(n) > 0).map(([n, l]) => `${fmt(Number(n))} ${l}`);
    }
    if (key === "maps") {
      const regions = (await fetchRegionSettings(supabase)).maps;
      const { count } = await supabase.from("galeripeta").select("id", { count: "exact", head: true }).in("region", regions);
      return [...(count ? [`${fmt(count)} peta`] : []), "5 wilayah kota"];
    }
    if (key === "events") {
      const { count } = await supabase.from("events").select("id", { count: "exact", head: true });
      return count ? [`${fmt(count)} event`, "Hasil lomba"] : ["Jadwal resmi", "Hasil lomba"];
    }
    if (key === "galeri") {
      const { data } = await supabase.from("galeri_kegiatan").select("is_prestasi, photos").eq("is_published", true);
      const rows = (data ?? []) as { is_prestasi: boolean; photos: unknown[] }[];
      const fotos = rows.reduce((a, r) => a + (Array.isArray(r.photos) ? r.photos.length : 0), 0);
      const pres = rows.filter((r) => r.is_prestasi).length;
      return [[rows.length, "kegiatan"], [fotos, "foto"], [pres, "prestasi"]].filter(([n]) => Number(n) > 0).map(([n, l]) => `${fmt(Number(n))} ${l}`);
    }
    if (key === "berita") {
      const { count } = await supabase.from("berita").select("id", { count: "exact", head: true }).eq("is_published", true);
      return count ? [`${fmt(count)} artikel`, "Diperbarui rutin"] : ["Diperbarui rutin"];
    }
    const { count } = await supabase.from("pengurus").select("id", { count: "exact", head: true });
    return count ? [`${fmt(count)} pengurus`, "Masa bakti 2026–2031"] : ["Masa bakti 2026–2031"];
  } catch {
    return [];
  }
}

/** Latar: kontur topografi + lintasan orienteering magenta besar yang menembus tepi kanan. */
function background() {
  const peaks = [{ x: 140, y: 520, r: 300, rings: 12, seed: 1.4 }, { x: 900, y: 120, r: 330, rings: 13, seed: 3.2 }];
  const contours = topoLines(W, H, peaks).map((l) => `<path d="${l.d}" stroke-width="${l.index ? 2.4 : 1.3}"/>`).join("");
  const course: [number, number][] = [[770, 560], [930, 330], [1110, 470], [1190, 150]];
  const trim = (a: [number, number], b: [number, number], ra: number, rb: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    return `<line x1="${a[0] + (dx / d) * ra}" y1="${a[1] + (dy / d) * ra}" x2="${b[0] - (dx / d) * rb}" y2="${b[1] - (dy / d) * rb}"/>`;
  };
  const [s, c1, c2, f] = course;
  const legs = [trim(s, c1, 62, 58), trim(c1, c2, 58, 58), trim(c2, f, 58, 84)].join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<g fill="none" stroke="#080859" stroke-opacity="0.07" stroke-linejoin="round">${contours}</g>
<g fill="none" stroke="${MAGENTA}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.85">${legs}
<path d="M ${s[0]} ${s[1] - 58} L ${s[0] + 52} ${s[1] + 32} L ${s[0] - 52} ${s[1] + 32} Z"/>
<circle cx="${c1[0]}" cy="${c1[1]}" r="56"/><circle cx="${c2[0]}" cy="${c2[1]}" r="56"/>
<circle cx="${f[0]}" cy="${f[1]}" r="54"/><circle cx="${f[0]}" cy="${f[1]}" r="80"/></g></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export async function GET(_req: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!(section in SECTIONS)) return new Response("Not found", { status: 404 });
  const key = section as SectionKey;
  const s = SECTIONS[key];
  const chips = await stats(key);
  const titleSize = s.headline.length > 30 ? 58 : s.headline.length > 18 ? 64 : 76;
  const fonts = await geist(`FONI DKI Jakarta Federasi Orienteering Nasional Indonesia ${s.label.toUpperCase()} ${s.headline} ${s.tagline} ${chips.join(" ")} fonijakarta.web.id${s.path} 0123456789`);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Geist", background: "#ffffff" }}>
        <img src={background()} alt="" width={W} height={H} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 760, height: H, background: "linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.8) 70%, rgba(255,255,255,0) 100%)", display: "flex" }} />

        {/* Logo + identitas */}
        <div style={{ position: "absolute", left: 56, top: 52, display: "flex", alignItems: "center", gap: 22 }}>
          {/* PNG persegi berpadding: dipangkas ke area logo agar tampil besar */}
          <div style={{ display: "flex", width: 230, height: 96, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
            <img src={`${SITE_URL}/logo/logofonidki.png`} alt="" width={230} height={230} style={{ width: 230, height: 230, flexShrink: 0 }} />
          </div>
          <div style={{ width: 2, height: 64, background: "#e2e8f0", display: "flex" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ color: "#080859", fontSize: 30, fontWeight: 800, letterSpacing: -0.5, display: "flex" }}>FONI DKI Jakarta</div>
            <div style={{ color: "#64748b", fontSize: 20, display: "flex" }}>Federasi Orienteering Nasional Indonesia</div>
          </div>
        </div>

        {/* Judul halaman, statistik, alamat: satu kolom agar tidak bertumpuk */}
        <div style={{ position: "absolute", left: 72, top: 220, width: 700, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#d97f0f", fontSize: 24, fontWeight: 800, letterSpacing: 5, textTransform: "uppercase" }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#faae47", display: "flex" }} />
            {s.label}
          </div>
          <div style={{ marginTop: 14, color: "#080859", fontSize: titleSize, fontWeight: 800, lineHeight: 1.04, letterSpacing: -1.5, display: "flex" }}>{s.headline}</div>
          <div style={{ marginTop: 16, color: "#475569", fontSize: 27, lineHeight: 1.3, display: "flex" }}>{s.tagline}</div>
          <div style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 12 }}>
            {chips.map((c) => (
              <div key={c} style={{ display: "flex", padding: "9px 20px", borderRadius: 999, background: "#080859", color: "#ffffff", fontSize: 22, fontWeight: 800 }}>{c}</div>
            ))}
          </div>
        </div>
        <div style={{ position: "absolute", left: 72, bottom: 44, display: "flex", color: "#94a3b8", fontSize: 21 }}>fonijakarta.web.id{s.path}</div>

        <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: 10, background: "#080859", display: "flex" }} />
        <div style={{ position: "absolute", left: 0, bottom: 10, width: 220, height: 4, background: "#faae47", display: "flex" }} />
      </div>
    ),
    { width: W, height: H, fonts, headers: CACHE },
  );
}
