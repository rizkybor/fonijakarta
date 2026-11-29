import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "./env";

const LOGIN_PATH = "/admin/login";
const REFRESH_MARGIN_S = 5 * 60;

/** Sisa umur access token (detik) dari cookie sesi @supabase/ssr, atau null bila tidak terbaca. */
function tokenTtl(request: NextRequest): number | null {
  try {
    const ref = new URL(supabaseUrl).hostname.split(".")[0];
    const base = `sb-${ref}-auth-token`;
    const chunks = request.cookies.getAll().filter((c) => c.name === base || c.name.startsWith(`${base}.`));
    if (chunks.length === 0) return null;
    chunks.sort((a, b) => (a.name === base ? -1 : Number(a.name.split(".").pop()) - Number(b.name.split(".").pop())));
    let raw = chunks.map((c) => c.value).join("");
    if (raw.startsWith("base64-")) raw = Buffer.from(raw.slice(7), "base64url").toString("utf8");
    const session = JSON.parse(raw) as { access_token?: string };
    const payload = session.access_token?.split(".")[1];
    if (!payload) return null;
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return exp ? exp - Math.floor(Date.now() / 1000) : null;
  } catch {
    return null;
  }
}

/**
 * Pemeriksaan optimistik + refresh sesi.
 * Token masih segar -> tanpa panggilan Auth (hemat 1 round trip); DAL requireAdmin()
 * tetap memverifikasi user di setiap halaman. Token hampir kedaluwarsa / tidak ada -> getUser() seperti biasa.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/logout") return NextResponse.next({ request });
  const isLoginPage = pathname === LOGIN_PATH;
  // Halaman login dengan pesan error (mis. bukan admin) harus bisa tampil meski masih ada sesi.
  const loginWithError = isLoginPage && request.nextUrl.searchParams.has("error");
  const ttl = tokenTtl(request);

  const redirectTo = (path: string, keepNext: boolean) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    if (keepNext) url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  };

  if (ttl !== null && ttl > REFRESH_MARGIN_S) {
    return isLoginPage && !loginWithError ? redirectTo("/admin", false) : NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isLoginPage) return redirectTo(LOGIN_PATH, true);
  if (user && isLoginPage && !loginWithError) return redirectTo("/admin", false);
  return response;
}
