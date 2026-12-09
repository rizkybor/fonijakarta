import "server-only";
import { AgeCell, checkClass } from "@/components/admin/ClassAge";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AdminSession } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import Avatar from "@/components/Avatar";
import RowLink from "@/components/admin/RowLink";
import { RowSelectBox } from "@/components/admin/BatchSelect";
import type { PointSystem } from "@/lib/points";
import { fmtDate } from "@/lib/datetime";

export type AtletFilters = { q?: string; region?: string; klub?: string; gender?: string; class?: string; status?: string; sort?: string; dir?: string };

export type RecapRow = {
  id: string; member_no: string | null; iof_id?: string | null; name: string; gender: "L" | "P"; class: string; photo: string | null; status: "active" | "inactive";
  klub_id: string; klub_name: string; region: string; klub_registered: boolean;
  birth_date: string | null; birth_place: string | null; phone: string | null; email: string | null; address: string | null;
  joined_at: string | null; si_card: string | null; notes: string | null; age: number | null;
  points: Record<string, number>; points_total: number; delegation_count: number; best_rank: number | null; last_delegation_at: string | null;
  created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null;
};

/** Kolom sort yang diizinkan (selain poin per sistem: "points:<system_id>"). */
export const SORTS: Record<string, { column: string; nulls?: "first" | "last" }> = {
  name: { column: "name" }, klub: { column: "klub_name" }, region: { column: "region" }, class: { column: "class" },
  age: { column: "age", nulls: "last" }, joined: { column: "joined_at", nulls: "last" }, total: { column: "points_total" },
  delegasi: { column: "delegation_count" }, rank: { column: "best_rank", nulls: "last" }, updated: { column: "updated_at" },
};

/** Cakupan berjenjang: provinsi semua, cabang wilayahnya, klub klubnya. */
export function recapScope(session: AdminSession): { region?: string; klubId?: string } {
  if (session.role === "cabang") return { region: session.region ?? "-" };
  if (session.role === "klub") return { klubId: session.klubId ?? "-" };
  return {};
}

export async function fetchRecap(filters: AtletFilters, page: number, session: AdminSession) {
  try {
    return await queryRecap(filters, page, session, true);
  } catch (e) {
    // Migrasi 3200 (IOF ID) belum dijalankan: cari tanpa kolom iof_id agar rekap tetap berfungsi.
    if (e instanceof Error && e.message.includes("iof_id")) return queryRecap(filters, page, session, false);
    throw e;
  }
}

async function queryRecap(filters: AtletFilters, page: number, session: AdminSession, withIof: boolean) {
  const [from, to] = pageRangePlusOne(page);
  const { data, error } = await recapQuery(await createServerSupabase(), filters, session, withIof).range(from, to);
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as RecapRow[]);
}

/** Semua baris sesuai filter & urutan aktif (untuk ekspor), maksimal `max` baris. */
export async function fetchRecapAll(filters: AtletFilters, session: AdminSession, max = 5000): Promise<{ rows: RecapRow[]; truncated: boolean }> {
  const supabase = await createServerSupabase();
  const run = async (withIof: boolean) => {
    const rows: RecapRow[] = [];
    for (let from = 0; from < max; from += 1000) {
      const { data, error } = await recapQuery(supabase, filters, session, withIof).range(from, Math.min(from + 999, max - 1));
      if (error) throw new Error(error.message);
      rows.push(...((data ?? []) as RecapRow[]));
      if (!data || data.length < 1000) return { rows, truncated: false };
    }
    return { rows, truncated: true };
  };
  try { return await run(true); } catch (e) {
    if (e instanceof Error && e.message.includes("iof_id")) return run(false);
    throw e;
  }
}

function recapQuery(supabase: Awaited<ReturnType<typeof createServerSupabase>>, filters: AtletFilters, session: AdminSession, withIof: boolean) {
  const scope = recapScope(session);
  let q = supabase.from("athlete_recap").select("*");
  if (scope.region) q = q.eq("region", scope.region); else if (filters.region) q = q.eq("region", filters.region);
  if (scope.klubId) q = q.eq("klub_id", scope.klubId); else if (filters.klub) q = q.eq("klub_id", filters.klub);
  if (filters.q) q = q.or(`name.ilike.${likePattern(filters.q)},klub_name.ilike.${likePattern(filters.q)},si_card.ilike.${likePattern(filters.q)},${withIof ? `iof_id.ilike.${likePattern(filters.q)},` : ""}member_no.ilike.${likePattern(filters.q)}`);
  if (filters.gender === "L" || filters.gender === "P") q = q.eq("gender", filters.gender);
  if (filters.class) q = q.eq("class", filters.class.toUpperCase().slice(0, 10));
  if (filters.status === "active" || filters.status === "inactive") q = q.eq("status", filters.status);

  const dir = filters.dir === "desc" ? "desc" : "asc";
  const sort = filters.sort ?? "name";
  if (sort.startsWith("points:") && /^[0-9a-f-]{36}$/i.test(sort.slice(7))) {
    q = q.order(`points->${sort.slice(7)}`, { ascending: dir === "asc", nullsFirst: false });
  } else {
    const s = SORTS[sort] ?? SORTS.name;
    q = q.order(s.column, { ascending: dir === "asc", nullsFirst: s.nulls === "first" });
  }
  if (sort !== "name") q = q.order("name");
  return q;
}

/** Ringkasan angka sesuai cakupan & filter wilayah/klub (tanpa filter teks). */
export async function fetchRecapStats(filters: AtletFilters, session: AdminSession) {
  const supabase = await createServerSupabase();
  const scope = recapScope(session);
  const base = () => {
    let q = supabase.from("athlete_recap").select("id", { count: "exact", head: true });
    if (scope.region) q = q.eq("region", scope.region); else if (filters.region) q = q.eq("region", filters.region);
    if (scope.klubId) q = q.eq("klub_id", scope.klubId); else if (filters.klub) q = q.eq("klub_id", filters.klub);
    return q;
  };
  const [total, male, female, active, delegated] = await Promise.all([
    base(), base().eq("gender", "L"), base().eq("gender", "P"), base().eq("status", "active"), base().gt("delegation_count", 0),
  ]);
  if (total.error) throw new Error(total.error.message);
  return { total: total.count ?? 0, male: male.count ?? 0, female: female.count ?? 0, active: active.count ?? 0, delegated: delegated.count ?? 0 };
}


/** Jumlah atlet per kelas (cakupan & filter wilayah/klub seperti ringkasan), dipisah aktif/total. */
export async function fetchClassCounts(filters: AtletFilters, session: AdminSession) {
  const supabase = await createServerSupabase();
  const scope = recapScope(session);
  const counts: Record<string, { total: number; active: number; L: number; P: number }> = {};
  for (let from = 0; ; from += 1000) {
    let q = supabase.from("athlete_recap").select("class, status, gender").order("id").range(from, from + 999);
    if (scope.region) q = q.eq("region", scope.region); else if (filters.region) q = q.eq("region", filters.region);
    if (scope.klubId) q = q.eq("klub_id", scope.klubId); else if (filters.klub) q = q.eq("klub_id", filters.klub);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as { class: string | null; status: string; gender: string }[]) {
      const k = (r.class ?? "").trim().toUpperCase() || "–";
      const c = (counts[k] ??= { total: 0, active: 0, L: 0, P: 0 });
      c.total++; if (r.status === "active") c.active++; if (r.gender === "L") c.L++; else if (r.gender === "P") c.P++;
    }
    if (!data || data.length < 1000) break;
  }
  return counts;
}

export function renderRecapRows(rows: RecapRow[], page: number, systems: PointSystem[], showRegion: boolean, showKlub: boolean) {
  const offset = (page - 1) * PAGE_SIZE;
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/atlet/${row.id}`} className={trClass}>
      <Td className="w-8 pr-0"><RowSelectBox id={row.id} label={row.name} /></Td>
      <IndexTd n={offset + i + 1} />
      <Td>
        <span className="flex items-center gap-2.5">
          <Avatar src={row.photo} alt="" size={32} className="rounded-lg" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-slate-900">{row.name}</span>
            <span className="block text-[11.5px] text-slate-400">{row.gender === "L" ? "Laki-laki" : "Perempuan"}{row.member_no ? ` · ${row.member_no}` : ""}</span>
          </span>
        </span>
      </Td>
      <Td><Badge tone="neutral">{row.class}</Badge></Td>
      <Td><AgeCell check={checkClass(row.class, row.birth_date)} /></Td>
      {showKlub ? <Td className="hidden md:table-cell"><span className="block truncate text-slate-800">{row.klub_name}</span>{showRegion ? <span className="block text-[11.5px] text-slate-400">{row.region}</span> : null}</Td> : null}
      <Td className="hidden lg:table-cell">{row.status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="neutral">Nonaktif</Badge>}</Td>
      {systems.map((s) => <Td key={s.id} align="right" className="hidden sm:table-cell tabular-nums">{row.points[s.id] || "–"}</Td>)}
      <Td align="right" className="hidden lg:table-cell tabular-nums">{row.delegation_count ? `${row.delegation_count}×${row.best_rank ? ` · #${row.best_rank}` : ""}` : "–"}</Td>
      <Td className="hidden xl:table-cell text-slate-500">{fmtDate(row.joined_at)}</Td>
      <Td align="right"><Link href={`/admin/atlet/${row.id}`} className={buttonClass("ghost", "sm")}>Detail <ArrowUpRight className="h-3.5 w-3.5" /></Link></Td>
    </RowLink>
  ));
}
