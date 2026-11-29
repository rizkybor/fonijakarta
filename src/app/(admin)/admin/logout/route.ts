import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Keluar lalu kembali ke halaman login. Dipakai saat sesi ada tetapi akun
 * tidak terdaftar sebagai admin, agar tidak terjadi loop /admin <-> /admin/login.
 */
export async function GET(request: NextRequest) {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut().catch(() => {});
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  const reason = request.nextUrl.searchParams.get("reason");
  if (reason) url.searchParams.set("error", reason);
  const res = NextResponse.redirect(url, { status: 303 });
  // Pastikan cookie sesi Supabase benar-benar terhapus di browser.
  for (const c of request.cookies.getAll()) {
    if (c.name.startsWith("sb-")) res.cookies.set({ name: c.name, value: "", path: "/", expires: new Date(0), maxAge: 0 });
  }
  return res;
}
