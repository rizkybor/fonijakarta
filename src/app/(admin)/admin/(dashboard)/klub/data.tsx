import "server-only";

import Link from "next/link";
import { Pencil, ExternalLink } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import { deleteKlub } from "./actions";

export type KlubFilters = { q?: string; region?: string; registered?: string };
type Row = { id: string; name: string; region: string; registered: boolean; athletes: { count: number }[] };

export async function fetchKlub(filters: KlubFilters, page: number, scope: string | null) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  let q = supabase
    .from("klub")
    .select("id, name, region, registered, athletes(count)")
    .order("region").order("name")
    .range(from, to);
  const region = scope ?? filters.region;
  if (region) q = q.eq("region", region);
  if (filters.q) q = q.ilike("name", likePattern(filters.q));
  if (filters.registered === "1") q = q.eq("registered", true);
  if (filters.registered === "0") q = q.eq("registered", false);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

export function renderKlubRows(rows: Row[], page: number) {
  const offset = (page - 1) * PAGE_SIZE;
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/klub/${row.id}`} className={trClass}>
      <IndexTd n={offset + i + 1} />
      <Td className="font-medium text-slate-900">{row.name}</Td>
      <Td className="hidden md:table-cell">{row.region}</Td>
      <Td align="right" className="tabular-nums">{row.athletes?.[0]?.count ?? 0}</Td>
      <Td>{row.registered ? <Badge tone="success">Terdaftar</Badge> : <Badge>Belum</Badge>}</Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          <Link href={`/keanggotaan/${row.id}`} target="_blank" title="Lihat di situs" className={buttonClass("ghost", "sm", "px-2")}><ExternalLink className="h-3.5 w-3.5" /></Link>
          <Link href={`/admin/klub/${row.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
          <DeleteButton label={`${row.name} beserta semua atletnya`} action={deleteKlub.bind(null, row.id)} />
        </div>
      </Td>
    </RowLink>
  ));
}
