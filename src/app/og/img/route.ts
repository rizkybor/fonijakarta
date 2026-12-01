import sharp from "sharp";

/** Gambar pratinjau tautan: hanya dari storage situs ini, dipotong 1200×630, JPEG ringan, cache panjang. */
const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;
const CACHE = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800";

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get("u");
  if (!u || !u.startsWith(STORAGE) || u.includes("..")) return new Response("Bad request", { status: 400 });
  try {
    const res = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!res.ok) return new Response("Not found", { status: 404 });
    const input = Buffer.from(await res.arrayBuffer());
    const out = await sharp(input, { failOn: "none" })
      .rotate()
      .resize(1200, 630, { fit: "cover", position: "attention" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 80, mozjpeg: true, progressive: true })
      .toBuffer();
    return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/jpeg", "Cache-Control": CACHE, "Content-Length": String(out.length) } });
  } catch {
    return new Response("Gagal memproses gambar", { status: 502 });
  }
}
