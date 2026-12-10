import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChangeRequestRow } from "@/lib/validations/changeRequest";

/** Data saat ini dari target pengajuan (atlet / klub), diratakan agar bisa dibandingkan dengan payload. */
export type CurrentData = { values: Record<string, unknown>; name?: string; memberNo?: string | null; className?: string | null };

/** Ratakan payload pengajuan: profile/private jadi kunci biasa, poin jadi "pt:<KODE>". */
export function flattenPayload(payload: ChangeRequestRow["payload"] | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload ?? {})) {
    if (k === "points" && v && typeof v === "object") for (const [code, n] of Object.entries(v)) out[`pt:${code.toUpperCase()}`] = n;
    else if ((k === "profile" || k === "private") && v && typeof v === "object") Object.assign(out, v);
    else out[k] = v;
  }
  return out;
}

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** Ambil data saat ini untuk pengajuan ubah/hapus atlet dan ubah profil klub (per id pengajuan). */
export async function fetchCurrentData(supabase: SupabaseClient, crs: ChangeRequestRow[]): Promise<Map<string, CurrentData>> {
  const result = new Map<string, CurrentData>();
  const athleteIds = [...new Set(crs.filter((c) => (c.type === "athlete_update" || c.type === "athlete_delete") && c.target_id).map((c) => c.target_id as string))];
  const klubIds = [...new Set(crs.filter((c) => c.type === "klub_update").map((c) => c.klub_id))];

  const [aRes, sRes, kRes, kpRes] = await Promise.all([
    athleteIds.length ? supabase.from("athletes").select("id, name, gender, class, photo, status, iof_id, member_no, athlete_points(system_id, points), athlete_profiles(*)").in("id", athleteIds) : Promise.resolve({ data: [] }),
    athleteIds.length ? supabase.from("point_systems").select("id, code") : Promise.resolve({ data: [] }),
    klubIds.length ? supabase.from("klub").select("*").in("id", klubIds) : Promise.resolve({ data: [] }),
    klubIds.length ? supabase.from("klub_private").select("*").in("klub_id", klubIds) : Promise.resolve({ data: [] }),
  ]);

  const codeOf = new Map(((sRes.data ?? []) as { id: string; code: string }[]).map((s) => [s.id, s.code.toUpperCase()]));
  const athletes = new Map<string, CurrentData>();
  for (const a of (aRes.data ?? []) as Record<string, unknown>[]) {
    const prof = (one(a.athlete_profiles as Record<string, unknown> | Record<string, unknown>[] | null) ?? {}) as Record<string, unknown>;
    const values: Record<string, unknown> = { name: a.name, gender: a.gender, class: a.class, photo: a.photo, status: a.status, iof_id: a.iof_id };
    for (const [k, v] of Object.entries(prof)) if (!["athlete_id", "created_at", "updated_at", "created_by", "updated_by"].includes(k)) values[k] = v;
    for (const p of (a.athlete_points as { system_id: string; points: number }[] | null) ?? []) {
      const code = codeOf.get(p.system_id);
      if (code) values[`pt:${code}`] = p.points;
    }
    athletes.set(a.id as string, { values, name: a.name as string, memberNo: (a.member_no as string) ?? null, className: (a.class as string) ?? null });
  }
  const priv = new Map(((kpRes.data ?? []) as Record<string, unknown>[]).map((p) => [p.klub_id as string, p]));
  const klubs = new Map<string, CurrentData>();
  for (const k of (kRes.data ?? []) as Record<string, unknown>[]) {
    klubs.set(k.id as string, { values: { ...k, ...(priv.get(k.id as string) ?? {}) }, name: k.name as string });
  }

  for (const c of crs) {
    const cur = c.type === "klub_update" ? klubs.get(c.klub_id) : c.target_id ? athletes.get(c.target_id) : undefined;
    if (cur) result.set(c.id, cur);
  }
  return result;
}

const norm = (k: string, v: unknown) => {
  if (k.startsWith("pt:")) return String(Number(v ?? 0) || 0);
  if (v == null) return "";
  return String(v).trim();
};

/** Bandingkan payload dengan data saat ini; kembalikan field yang berubah dan jumlah field yang sama. */
export function diffRequest(payload: Record<string, unknown>, current: Record<string, unknown>) {
  const changed: { key: string; before: unknown; after: unknown }[] = [];
  let same = 0;
  for (const [k, after] of Object.entries(payload)) {
    if (k === "note") continue;
    const before = current[k];
    if (norm(k, before) === norm(k, after)) same++;
    else changed.push({ key: k, before, after });
  }
  return { changed, same };
}
