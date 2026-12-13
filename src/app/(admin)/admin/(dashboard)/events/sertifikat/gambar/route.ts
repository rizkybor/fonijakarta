import { requireRole } from "@/lib/auth/admin";
import { getCertDefaults } from "@/lib/certAssets";
import { loadSignatureImage } from "@/lib/certSigners";

/** Pratinjau gambar tanda tangan / stempel (berkas privat) untuk halaman Pengaturan sertifikat: ?k=signature|stamp */
export async function GET(request: Request) {
  await requireRole("superadmin", "admin");
  const k = new URL(request.url).searchParams.get("k");
  const d = await getCertDefaults();
  const img = await loadSignatureImage(k === "stamp" ? d.stamp : d.signer.signature);
  if (!img) return new Response("Tidak ada gambar", { status: 404 });
  return new Response(Buffer.from(img.bytes), { headers: { "Content-Type": img.png ? "image/png" : "image/jpeg", "Cache-Control": "private, no-store" } });
}
