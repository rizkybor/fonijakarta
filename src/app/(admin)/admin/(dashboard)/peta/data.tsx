import "server-only";

import Link from "next/link";
import Image from "next/image";
import { Pencil, Lock } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import type { PetaRow } from "@/lib/validations/peta";
import { freshThreshold, mapFreshness, mappersOf, lastUpdate, fmtMapperDate } from "@/lib/peta";
import { deletePeta } from "./actions";

export type PetaFilters = { q?: string; region?: string; kebaruan?: string };
type Row = Pick<PetaRow, "id" | "name" | "region" | "scale" | "year" | "image"> & { created_by?: string | null; latest_year?: number | null; mappers?: unknown };

export async function fetchPeta(filters: PetaFilters, page: number, scope: string | null) {
  try {
    return await queryPeta(filters, page, scope, true);
  } catch (e) {
    // Migrasi 3300 belum dijalankan: tampilkan daftar tanpa riwayat mapper / filter kebaruan.
    if (e instanceof Error && /latest_year|mappers/.test(e.message)) return queryPeta({ ...filters, kebaruan: undefined }, page, scope, false);
    throw e;
  }
}

async function queryPeta(filters: PetaFilters, page: number, scope: string | null, v2: boolean) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  let q = supabase
    .from("galeripeta")
    .select(v2 ? "id, name, region, scale, year, image, created_by, latest_year, mappers" : "id, name, region, scale, year, image, created_by")
    .order("region").order("name")
    .range(from, to);
  const region = scope ?? filters.region;
  if (region) q = q.eq("region", region);
  if (filters.q) q = q.ilike("name", likePattern(filters.q));
  if (filters.kebaruan === "terbaru") q = q.gte("latest_year", freshThreshold());
  if (filters.kebaruan === "lama") q = q.or(`latest_year.lt.${freshThreshold()},latest_year.is.null`);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as unknown as Row[]);
}

export function renderPetaRows(rows: Row[], page: number, viewer?: { role: string; userId: string }) {
  const offset = (page - 1) * PAGE_SIZE;
  const owns = (r: Row) => !viewer || viewer.role !== "cabang" || (Boolean(r.created_by) && r.created_by === viewer.userId);
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/peta/${row.id}`} className={trClass}>
      <IndexTd n={offset + i + 1} />
      <Td>
        <div className="flex items-center gap-3">
          <div className="relative h-8 w-12 shrink-0 overflow-hidden rounded bg-slate-100">
            {row.image ? <Image src={row.image} alt="" fill unoptimized sizes="56px" className="object-cover" /> : null}
          </div>
          <span className="font-medium text-slate-900">{row.name}</span>
        </div>
      </Td>
      <Td className="hidden md:table-cell">{row.region}</Td>
      <Td className="hidden md:table-cell">{row.scale}</Td>
      <Td className="hidden lg:table-cell">{row.year}</Td>
      <Td>{(() => {
        const ms = mappersOf(row.mappers); const f = mapFreshness(row.year, ms, row.latest_year); const up = lastUpdate(ms);
        return <span className="flex flex-col items-start gap-0.5">{f.fresh ? <Badge tone="success">Peta terbaru</Badge> : <Badge tone="neutral">Peta lama</Badge>}{up ? <span className="text-[11px] text-slate-400">Diperbarui {fmtMapperDate(up.date)}</span> : null}</span>;
      })()}</Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          {owns(row) ? <>
            <Link href={`/admin/peta/${row.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
            <DeleteButton label={row.name} action={deletePeta.bind(null, row.id)} />
          </> : <Link href={`/admin/peta/${row.id}`} className={buttonClass("ghost", "sm")} title="Dibuat Pengurus Provinsi; hanya bisa dilihat"><Lock className="h-3.5 w-3.5" /> Lihat</Link>}
        </div>
      </Td>
    </RowLink>
  ));
}
