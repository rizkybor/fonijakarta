/**
 * Gerbang maintenance untuk proxy (src/proxy.ts). Tidak memakai React/"server-only" agar aman di proxy.
 *  - isMaintenanceOn(): baca site_settings.maintenance lewat REST (anon, publik baca), cache singkat per instance.
 *  - Token pratinjau: cookie bertanda tangan HMAC-SHA256 agar tidak bisa dipalsukan; dibuat di /admin/pratinjau
 *    hanya untuk Pengurus Provinsi. Kunci: MAINTENANCE_PREVIEW_SECRET, bila kosong memakai SUPABASE_SERVICE_ROLE_KEY.
 */
export const PREVIEW_COOKIE = "foni_preview";
const TTL_MS = 10_000;
const PREVIEW_HOURS = 12;

type Cache = { on: boolean; at: number };
const g = globalThis as unknown as { __foniMaint?: Cache };

export async function isMaintenanceOn(): Promise<boolean> {
  const now = Date.now();
  if (g.__foniMaint && now - g.__foniMaint.at < TTL_MS) return g.__foniMaint.on;
  let on = false;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const res = await fetch(`${url}/rest/v1/site_settings?key=eq.maintenance&select=value`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const rows = (await res.json()) as { value?: { enabled?: unknown } }[];
        on = rows[0]?.value?.enabled === true;
      }
    }
  } catch {
    // Gagal membaca: situs tetap terbuka (lebih aman daripada mengunci situs karena gangguan jaringan)
    on = g.__foniMaint?.on ?? false;
  }
  g.__foniMaint = { on, at: now };
  return on;
}

const secret = () => process.env.MAINTENANCE_PREVIEW_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Token "<kedaluwarsa ms>.<tanda tangan>" */
export async function createPreviewToken(): Promise<{ value: string; maxAge: number }> {
  const exp = Date.now() + PREVIEW_HOURS * 3600_000;
  return { value: `${exp}.${await hmac(`preview:${exp}`)}`, maxAge: PREVIEW_HOURS * 3600 };
}

export async function verifyPreviewToken(token: string | undefined): Promise<boolean> {
  if (!token || !secret()) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp < Date.now()) return false;
  const expected = await hmac(`preview:${exp}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}
