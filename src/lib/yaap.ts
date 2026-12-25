import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Integrasi YAAP (platform tiket & pembayaran, migrasi 8300).
 * YAAP → SISDAT: setiap permintaan ditandatangani HMAC-SHA256 atas "<timestamp>.<body mentah>" dengan
 * YAAP_SHARED_SECRET (sama di kedua server). Header: x-yaap-timestamp (detik unix), x-yaap-signature (hex).
 * Permintaan lebih dari 5 menit ditolak (anti-replay).
 */
const MAX_SKEW_S = 300;

export const yaapConfigured = () => (process.env.YAAP_SHARED_SECRET ?? "").length >= 32;

/** URL publik event di YAAP (tombol daftar di halaman SISDAT); null bila NEXT_PUBLIC_YAAP_URL kosong. */
export function yaapEventUrl(yaapEventId: string | null | undefined) {
  const base = (process.env.NEXT_PUBLIC_YAAP_URL ?? "").replace(/\/+$/, "");
  return base && yaapEventId ? `${base}/event/${yaapEventId}` : null;
}

const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();

function safeEqual(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Baca & verifikasi permintaan dari YAAP. Mengembalikan body JSON, atau Response error. */
export async function readSignedRequest<T>(request: Request): Promise<{ body: T } | { error: Response }> {
  const fail = (status: number, message: string) => ({ error: Response.json({ ok: false, error: message }, { status }) });
  if (!yaapConfigured()) return fail(503, "Integrasi YAAP belum dikonfigurasi");
  const ts = request.headers.get("x-yaap-timestamp") ?? "";
  const sig = request.headers.get("x-yaap-signature") ?? "";
  const raw = await request.text();
  if (raw.length > 20_000) return fail(413, "Body terlalu besar");
  const now = Math.floor(Date.now() / 1000);
  if (!/^\d{9,11}$/.test(ts) || Math.abs(now - Number(ts)) > MAX_SKEW_S) return fail(401, "Timestamp tidak valid");
  if (!/^[0-9a-f]{64}$/i.test(sig)) return fail(401, "Tanda tangan tidak valid");
  const expected = hmac(process.env.YAAP_SHARED_SECRET!, `${ts}.${raw}`);
  if (!safeEqual(expected, Buffer.from(sig, "hex"))) return fail(401, "Tanda tangan tidak valid");
  try {
    return { body: JSON.parse(raw) as T };
  } catch {
    return fail(400, "JSON tidak valid");
  }
}

// ---------- Token FiDi ----------
// Diterbitkan SISDAT setelah FiDi + tanggal lahir cocok; YAAP menyimpannya dan mengirim balik saat pembayaran lunas.
// Isi: event SISDAT, id atlet, kedaluwarsa. Tidak memuat tanggal lahir/kontak. Ditandatangani kunci turunan.
const TOKEN_TTL_S = 3 * 24 * 3600; // invoice YAAP berlaku 24 jam; beri kelonggaran
const tokenKey = () => hmac(process.env.YAAP_SHARED_SECRET!, "fonijakarta:fidi-token:v1");
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signFidiToken(eventId: string, athleteId: string) {
  const payload = b64(JSON.stringify({ e: eventId, a: athleteId, x: Math.floor(Date.now() / 1000) + TOKEN_TTL_S }));
  return `${payload}.${b64(hmac(tokenKey(), payload))}`;
}

/** id atlet dari token yang sah untuk event ini; null bila tidak sah/kedaluwarsa. */
export function verifyFidiToken(token: unknown, eventId: string): string | null {
  if (typeof token !== "string" || token.length > 500) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  if (!safeEqual(hmac(tokenKey(), payload), Buffer.from(sig, "base64url"))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e?: string; a?: string; x?: number };
    if (p.e !== eventId || typeof p.a !== "string" || !p.x || p.x < Date.now() / 1000) return null;
    return p.a;
  } catch {
    return null;
  }
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
