import type { SupabaseClient } from "@supabase/supabase-js";

export type PointSystem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
};

export type AthletePointRow = { system_id: string; points: number };

/** Sistem poin aktif, urut sort_order. Dipakai situs publik dan admin. */
export async function fetchActivePointSystems(supabase: SupabaseClient): Promise<PointSystem[]> {
  const { data } = await supabase
    .from("point_systems")
    .select("id, code, name, description, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  return (data ?? []) as PointSystem[];
}

/** Peta system_id -> poin dari relasi athlete_points. */
export function pointsBySystem(rows: AthletePointRow[] | null | undefined): Record<string, number> {
  const map: Record<string, number> = {};
  for (const r of rows ?? []) map[r.system_id] = r.points;
  return map;
}

/** Baca nilai poin dari FormData (field "points.<code>") untuk sistem aktif. */
export function readPointsFromForm(formData: FormData, systems: PointSystem[]): { points: Record<string, number>; error?: string } {
  const points: Record<string, number> = {};
  for (const s of systems) {
    const raw = String(formData.get(`points.${s.code}`) ?? "").trim();
    if (raw === "") { points[s.code] = 0; continue; }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) return { points, error: `Poin ${s.name} harus bilangan bulat ≥ 0.` };
    points[s.code] = n;
  }
  return { points };
}

/** Kolom select atlet beserta poin. */
export const ATHLETE_WITH_POINTS = "*, athlete_points(system_id, points)";

/**
 * Jalankan query utama; bila gagal (mis. relasi athlete_points belum ada karena
 * migrasi belum dijalankan), pakai query cadangan tanpa relasi.
 */
export async function withPointsFallback<T>(
  primary: () => PromiseLike<{ data: T | null; error: { message: string } | null }>,
  fallback: () => PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T | null> {
  const first = await primary();
  if (!first.error) return first.data;
  const second = await fallback();
  return second.data;
}
