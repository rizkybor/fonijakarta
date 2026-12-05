import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { isMaintenanceOn, verifyPreviewToken, PREVIEW_COOKIE } from "@/lib/maintenanceGate";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return updateSession(request);

  // Halaman publik: saat mode maintenance aktif, tulis ulang ke /perbaikan sebelum halaman/cache disajikan,
  // sehingga isi situs tidak pernah terkirim. Pengurus Provinsi dengan token pratinjau sah tetap lolos.
  if (await isMaintenanceOn()) {
    if (await verifyPreviewToken(request.cookies.get(PREVIEW_COOKIE)?.value)) return NextResponse.next();
    const res = NextResponse.rewrite(new URL("/perbaikan", request.url));
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Area admin (sesi Supabase)
    "/admin/:path*",
    // Halaman publik untuk gerbang maintenance; aset, gambar OG, layar perbaikan, dan berkas statis dikecualikan
    "/((?!_next/|admin|api/|og/|perbaikan|pratinjau|.*\\.[A-Za-z0-9]+$).*)",
  ],
};
