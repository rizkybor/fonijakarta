import { ImageResponse } from "next/og";
import { supabase } from "@/lib/supabase";
import { SITE_URL } from "@/lib/site";

export const alt = "Profil klub orienteering anggota FONI DKI Jakarta";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

const SITE = SITE_URL;
// Cache di CDN Vercel: crawler (WhatsApp, Facebook) punya batas waktu singkat
const CACHE = { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" };

/** Kartu Open Graph per klub: logo klub (atau logo FONI), nama, wilayah, jumlah atlet, kredit FONI DKI Jakarta. */
export default async function Image({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  const { data } = /^[0-9a-f-]{36}$/i.test(clubId)
    ? await supabase.from("klub").select("name, region, registered, logo, athletes(count)").eq("id", clubId).maybeSingle()
    : { data: null };
  const club = data as { name: string; region: string; registered: boolean; logo: string | null; athletes: { count: number }[] } | null;
  const name = club?.name ?? "Klub tidak ditemukan";
  const region = club?.region ?? "DKI Jakarta";
  const count = club?.athletes?.[0]?.count ?? 0;
  const logo = club?.logo && /^https?:\/\//.test(club.logo) ? club.logo : null;
  const fontSize = name.length > 28 ? 52 : name.length > 18 ? 64 : 76;

  // Klub tanpa logo: pakai gambar Open Graph bawaan situs (sama seperti halaman lain)
  if (!logo) {
    return new ImageResponse(
      (<div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff" }}><img src={`${SITE}/logo/LOGO_FONI_DKI.jpg`} alt="" width={1200} height={630} style={{ width: 1200, height: 630, objectFit: "cover" }} /></div>),
      { ...size, headers: CACHE },
    );
  }

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", position: "relative", fontFamily: "sans-serif" }}>
        {/* sapuan diagonal bendera kontrol, samar */}
        <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, background: "linear-gradient(115deg, #ffffff 58%, rgba(250,174,71,0.14) 58.2%)", display: "flex" }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, background: "#080859", display: "flex" }} />
        <div style={{ position: "absolute", left: 0, bottom: 10, width: 220, height: 4, background: "#faae47", display: "flex" }} />

        {/* logo klub dalam ubin */}
        <div style={{ position: "absolute", left: 72, top: 115, width: 400, height: 400, borderRadius: 48, background: "#ffffff", border: "3px solid #e5e7eb", boxShadow: "0 24px 60px rgba(8,8,89,0.12)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <img src={logo} alt="" width={320} height={320} style={{ objectFit: "contain", width: 320, height: 320 }} />
        </div>

        {/* teks */}
        <div style={{ position: "absolute", left: 528, top: 110, width: 600, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#6b7280", fontSize: 24, letterSpacing: 4, textTransform: "uppercase", fontWeight: 700 }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#faae47", display: "flex" }} />
            Klub Orienteering · {region}
          </div>
          <div style={{ marginTop: 22, color: "#080859", fontSize, fontWeight: 800, lineHeight: 1.05, display: "flex" }}>{name}</div>
          <div style={{ marginTop: 26, display: "flex", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", padding: "10px 20px", borderRadius: 999, background: "#080859", color: "#ffffff", fontSize: 24, fontWeight: 700 }}>{count} atlet</div>
            <div style={{ display: "flex", alignItems: "center", padding: "10px 20px", borderRadius: 999, background: club?.registered ? "#ecfdf5" : "#f1f5f9", color: club?.registered ? "#047857" : "#475569", fontSize: 24, fontWeight: 700, border: `2px solid ${club?.registered ? "#a7f3d0" : "#e2e8f0"}` }}>{club?.registered ? "Klub terdaftar resmi" : "Belum terdaftar"}</div>
          </div>
        </div>

        {/* kredit FONI */}
        <div style={{ position: "absolute", left: 528, bottom: 58, display: "flex", alignItems: "center", gap: 18 }}>
          <img src={`${SITE}/logo/logofonidki.png`} alt="" width={64} height={64} style={{ width: 64, height: 64, objectFit: "contain" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ color: "#080859", fontSize: 26, fontWeight: 800, display: "flex" }}>FONI DKI Jakarta</div>
            <div style={{ color: "#6b7280", fontSize: 20, display: "flex" }}>Direktori keanggotaan · fonijakarta.web.id</div>
          </div>
        </div>
      </div>
    ),
    { ...size, headers: CACHE },
  );
}
