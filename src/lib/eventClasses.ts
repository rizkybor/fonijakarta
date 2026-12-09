import { ATHLETE_CLASSES } from "@/lib/validations/klub";

/**
 * Kelas yang dibuka per event (migrasi 6700, kolom events.classes). Kosong/null = semua kelas dibuka.
 * Atlet yang kelasnya tidak dibuka dipindah ke kelas dibuka terdekat yang sah:
 *  - junior (≤ 20): naik ke kelas junior dibuka terdekat di atasnya, lalu kelas 21 (M14 → M18);
 *  - master (35+): turun ke kelas master dibuka terdekat di bawahnya, lalu kelas 21 (M45 → M40 / M21);
 *  - kelas 21: tidak ada pengganti.
 * Aturan yang sama dipasang di database (trigger event_participants), jadi juga berlaku untuk pendaftaran klub & publik.
 */
const ALL = ATHLETE_CLASSES as readonly string[];

/** Normalisasi daftar kelas event: hanya kelas dikenal, urutan baku. null = tidak dibatasi. */
export function eventClassList(classes: readonly string[] | null | undefined): string[] | null {
  if (!classes?.length) return null;
  const set = new Set(classes);
  const list = ALL.filter((c) => set.has(c));
  return list.length && list.length < ALL.length ? list : null;
}

/** Kelas yang bisa dipilih untuk event (semua bila tidak dibatasi). */
export const openClasses = (classes: readonly string[] | null | undefined): readonly string[] => eventClassList(classes) ?? ALL;

export type ClassFit = { cls: string | null; moved: boolean; error?: string };

export function fitClass(cls: string | null | undefined, classes: readonly string[] | null | undefined): ClassFit {
  const open = eventClassList(classes);
  if (!cls) return { cls: null, moved: false };
  if (!open || open.includes(cls)) return { cls, moved: false };
  const m = /^([MW])(\d{2})$/.exec(cls);
  const fail = { cls: null, moved: false, error: `Kelas ${cls} tidak dibuka di event ini dan tidak ada kelas pengganti yang sah.` };
  if (!m) return fail;
  const sex = m[1], n = Number(m[2]);
  const nums = open.filter((c) => c[0] === sex).map((c) => Number(c.slice(1)));
  let pick: number | undefined;
  if (n <= 20) pick = nums.filter((x) => x > n && x <= 21).sort((a, b) => a - b)[0];
  else if (n >= 35) pick = nums.filter((x) => x >= 35 && x < n).sort((a, b) => b - a)[0] ?? (nums.includes(21) ? 21 : undefined);
  return pick === undefined ? fail : { cls: `${sex}${pick}`, moved: true };
}

/** Teks singkat untuk catatan: "M14 → M18 (M14 tidak dibuka)". */
export const movedNote = (from: string, to: string) => `${from} → ${to} (${from} tidak dibuka)`;

/**
 * Kelas peserta di event (aturan migrasi 6900): kelas sesuai usia pada tanggal event bila kelas itu dibuka,
 * selain itu kelas dibuka terdekat. Tanpa usia → kelas yang diisi (tetap dicek terhadap kelas dibuka).
 */
export function eventClassFor(ageClass: string | null, fallback: string | null, classes: readonly string[] | null | undefined): ClassFit {
  return fitClass(ageClass ?? fallback, classes);
}
