/**
 * Format tanggal & waktu Indonesia (WIB, Asia/Jakarta). Dipakai di seluruh CMS
 * agar tampilan konsisten di server maupun browser, apa pun zona waktu mesinnya.
 */
export const TZ = "Asia/Jakarta";

function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  // Tanggal polos (YYYY-MM-DD) dibaca sebagai tanggal lokal Jakarta, bukan UTC.
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00+07:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 30 Nov 2026 */
export function fmtDate(v: string | Date | null | undefined, style: "short" | "long" = "short", fallback = "–"): string {
  const d = toDate(v); if (!d) return fallback;
  return d.toLocaleDateString("id-ID", { timeZone: TZ, day: "2-digit", month: style, year: "numeric" });
}

/** 30 Nov 2026, 14.05 WIB */
export function fmtDateTime(v: string | Date | null | undefined, opts: { seconds?: boolean; year?: boolean; style?: "short" | "long" } = {}, fallback = "–"): string {
  const d = toDate(v); if (!d) return fallback;
  const text = d.toLocaleString("id-ID", { timeZone: TZ, day: "2-digit", month: opts.style ?? "short", ...(opts.year === false ? {} : { year: "numeric" }), hour: "2-digit", minute: "2-digit", ...(opts.seconds ? { second: "2-digit" } : {}) });
  return `${text} WIB`;
}

/** 14.05 WIB */
export function fmtTime(v: string | Date | null | undefined, fallback = "–"): string {
  const d = toDate(v); if (!d) return fallback;
  return `${d.toLocaleTimeString("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })} WIB`;
}

/** Tanggal hari ini di Jakarta, YYYY-MM-DD. */
export function todayJakartaIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}

/** Usia (tahun penuh) pada tanggal acuan, dihitung menurut kalender Jakarta. */
export function ageOn(birth: string | null | undefined, at: string | Date | null | undefined): number | null {
  if (!birth || !/^\d{4}-\d{2}-\d{2}/.test(birth)) return null;
  const ref = toDate(at); if (!ref) return null;
  const [by, bm, bd] = birth.slice(0, 10).split("-").map(Number);
  const [ry, rm, rd] = ref.toLocaleDateString("en-CA", { timeZone: TZ }).split("-").map(Number);
  const age = ry - by - (rm < bm || (rm === bm && rd < bd) ? 1 : 0);
  return age >= 0 ? age : null;
}
