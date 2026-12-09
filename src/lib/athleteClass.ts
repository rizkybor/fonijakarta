/**
 * Aturan usia vs kelas atlet (usia aktual, dihitung dari tanggal lahir).
 *  - Kelas junior (10–20): usia tidak boleh melebihi angka kelas. Usia 19 di M18 → harus pindah ke M20.
 *    Turun ke kelas di bawah usia tidak boleh; naik ke kelas di atas usia boleh (mis. usia 16 di M18/M21).
 *  - Kelas 21 (open): semua usia boleh.
 *  - Kelas master (35+): usia minimal sama dengan angka kelas.
 */
import { TZ, ageOn } from "@/lib/datetime";

export type ClassCheck =
  | { status: "ok"; age: number }
  | { status: "soon"; age: number; days: number; suggested: string; message: string }
  | { status: "invalid"; age: number; suggested: string; message: string };

const SOON_DAYS = 60;

function parseClass(cls: string | null | undefined): { sex: "M" | "W"; n: number } | null {
  const m = /^([MW])(\d{2})$/.exec((cls ?? "").trim().toUpperCase());
  return m ? { sex: m[1] as "M" | "W", n: Number(m[2]) } : null;
}

const JUNIOR = [10, 12, 14, 16, 18, 20];
const MASTER = [35, 40, 45, 50, 55, 60];

/** Kelas yang sesuai usia: junior terkecil yang masih memuat usia, atau 21. */
export function suggestClass(sex: "M" | "W", age: number): string {
  const j = JUNIOR.find((n) => age <= n);
  return `${sex}${j ?? 21}`;
}

function daysUntilBirthday(birth: string, today: string): number {
  const [, bm, bd] = birth.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  let next = Date.UTC(ty, bm - 1, bd);
  if (next <= t) next = Date.UTC(ty + 1, bm - 1, bd);
  return Math.round((next - t) / 86_400_000);
}

/** Periksa kelas terhadap usia pada tanggal acuan (default hari ini, WIB). */
export function checkClass(cls: string | null | undefined, birth: string | null | undefined, at: string | Date = new Date()): ClassCheck | null {
  const c = parseClass(cls);
  const age = ageOn(birth, at);
  if (!c || age === null || !birth) return null;
  if (JUNIOR.includes(c.n)) {
    if (age > c.n) {
      const s = suggestClass(c.sex, age);
      return { status: "invalid", age, suggested: s, message: `Usia ${age} tahun melebihi batas ${c.sex}${c.n}. Ganti kelas ke ${s} atau kelas di atasnya.` };
    }
    if (age === c.n) {
      const ref = (at instanceof Date ? at : new Date(at)).toLocaleDateString("en-CA", { timeZone: TZ });
      const days = daysUntilBirthday(birth, ref);
      if (days <= SOON_DAYS) {
        const s = suggestClass(c.sex, age + 1);
        return { status: "soon", age, days, suggested: s, message: `${days} hari lagi berusia ${age + 1} tahun dan tidak boleh lagi di ${c.sex}${c.n}. Siapkan pindah ke ${s}.` };
      }
    }
    return { status: "ok", age };
  }
  if (MASTER.includes(c.n) && age < c.n) {
    const s = `${c.sex}21`;
    return { status: "invalid", age, suggested: s, message: `Usia ${age} tahun belum cukup untuk ${c.sex}${c.n} (minimal ${c.n} tahun). Gunakan ${s}.` };
  }
  return { status: "ok", age };
}
