import "server-only";

import Link from "next/link";
import { Pencil, IdCard } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import { RowSelectBox } from "@/components/admin/BatchSelect";
import { SDM_ROLES, type SdmRow } from "@/lib/validations/sdm";
import { deleteSdm } from "./actions";

export type SdmFilters = { q?: string; region?: string; role?: string };
type Row = Pick<SdmRow, "id" | "name" | "region" | "role" | "phone" | "club">;

export async function fetchSdm(filters: SdmFilters, page: number, scope: string | null) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  let q = supabase
    .from("sdm_tersertifikasi")
    .select("id, name, region, role, phone, club")
    .order("region").order("role").order("name")
    .range(from, to);
  const region = scope ?? filters.region;
  if (region) q = q.eq("region", region);
  if (filters.q) q = q.or(`name.ilike.${likePattern(filters.q)},club.ilike.${likePattern(filters.q)}`);
  if (filters.role) q = q.eq("role", filters.role);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

const TONE: Record<string, "info" | "success" | "warning"> = { mapper: "info", planner: "success", adviser: "warning" };

export function renderSdmRows(rows: Row[], page: number) {
  const offset = (page - 1) * PAGE_SIZE;
  const label = (v: string) => SDM_ROLES.find((r) => r.value === v)?.label ?? v;
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/sdm/${row.id}`} className={trClass}>
      <Td className="w-8 pr-0"><RowSelectBox id={row.id} label={row.name} /></Td>
      <IndexTd n={offset + i + 1} />
      <Td className="font-medium text-slate-900">{row.name}</Td>
      <Td><Badge tone={TONE[row.role] ?? "neutral"}>{label(row.role)}</Badge></Td>
      <Td className="hidden md:table-cell">{row.region}</Td>
      <Td className="hidden lg:table-cell">{row.club}</Td>
      <Td className="hidden lg:table-cell tabular-nums">{row.phone}</Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          <a href={`/admin/sdm/${row.id}/kartu`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")} title="Unduh FIDI, FONI DKI Identity (PDF)"><IdCard className="h-3.5 w-3.5" /> FIDI</a>
          <Link href={`/admin/sdm/${row.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
          <DeleteButton label={row.name} action={deleteSdm.bind(null, row.id)} />
        </div>
      </Td>
    </RowLink>
  ));
}
