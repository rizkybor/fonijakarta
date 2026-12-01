/**
 * Riwayat mapper dan kebaruan peta (dipakai SISDAT dan situs publik).
 * Kebaruan diukur dari tahun berjalan dengan tahun terakhir peta: tahun pembaruan terakhir,
 * atau tahun pembuatan bila peta belum pernah diperbarui.
 */
export type MapperKind = "pembuat" | "pembaruan";
/** names: satu atau lebih mapper; name: gabungan nama untuk tampilan ("A, B & C"). */
export type MapperEntry = { kind: MapperKind; names: string[]; name: string; date: string; note?: string | null };

export const joinNames = (names: string[]) => (names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`);

/** Peta dianggap "terbaru" bila usianya (tahun berjalan − tahun terakhir) paling lama sekian tahun. */
export const FRESH_MAX_AGE = 2;

export const MAPPER_KIND_LABEL: Record<MapperKind, string> = { pembuat: "Pembuat", pembaruan: "Pembaruan" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2024" | "Mar 2026" | "14 Mar 2026" */
export function fmtMapperDate(d: string | null | undefined) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  if (!m) return y;
  const mon = MONTHS[Number(m) - 1] ?? m;
  return day ? `${Number(day)} ${mon} ${y}` : `${mon} ${y}`;
}

export const currentYearJakarta = () => Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta", year: "numeric" }));

/** Normalisasi isi kolom mappers (JSONB) menjadi daftar terurut: pembuat dulu, lalu pembaruan menurut tanggal. */
export function mappersOf(raw: unknown): MapperEntry[] {
  if (!Array.isArray(raw)) return [];
  type Raw = { kind?: unknown; name?: unknown; names?: unknown; date?: unknown; note?: unknown };
  const list: MapperEntry[] = (raw as Raw[])
    .filter((e) => Boolean(e) && typeof e === "object" && (e.kind === "pembuat" || e.kind === "pembaruan"))
    .map((e) => {
      // Data baru: names[]; data lama: name (satu nama)
      const names = (Array.isArray(e.names) ? e.names : typeof e.name === "string" ? [e.name] : [])
        .filter((n): n is string => typeof n === "string").map((n) => n.trim()).filter(Boolean);
      return { kind: e.kind as MapperKind, names, name: joinNames(names), date: typeof e.date === "string" ? e.date : "", note: typeof e.note === "string" ? e.note : null };
    })
    .filter((e) => e.names.length > 0);
  return list.sort((a, b) => (a.kind === b.kind ? a.date.localeCompare(b.date) : a.kind === "pembuat" ? -1 : 1));
}

export function lastUpdate(mappers: MapperEntry[]) {
  const ups = mappers.filter((m) => m.kind === "pembaruan" && /^\d{4}/.test(m.date));
  return ups.length ? ups.reduce((a, b) => (b.date > a.date ? b : a)) : null;
}

export type Freshness = { latestYear: number | null; age: number | null; fresh: boolean; updated: boolean };

/** Kebaruan peta. latestYear dari kolom latest_year bila ada, selain itu dihitung dari year + mappers. */
export function mapFreshness(year: string | null | undefined, mappers: MapperEntry[], latestYear?: number | null, now = currentYearJakarta()): Freshness {
  const upd = lastUpdate(mappers);
  const made = year && /^\d{4}$/.test(year) ? Number(year) : null;
  const computed = Math.max(made ?? 0, upd ? Number(upd.date.slice(0, 4)) : 0) || null;
  const ly = latestYear ?? computed;
  const age = ly == null ? null : Math.max(0, now - ly);
  return { latestYear: ly, age, fresh: age != null && age <= FRESH_MAX_AGE, updated: Boolean(upd) };
}

/** Batas tahun: latest_year >= batas → terbaru. */
export const freshThreshold = (now = currentYearJakarta()) => now - FRESH_MAX_AGE;
