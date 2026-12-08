import "server-only";
import type { Role } from "@/lib/auth/roles";

import Link from "next/link";
import { Pencil, ExternalLink, KeyRound, Lock } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import { deleteKlub } from "./actions";

export type KlubFilters = { q?: string; region?: string; registered?: string; account?: string };
type Row = { id: string; name: string; region: string; registered: boolean; created_by: string | null; athletes: { count: number }[] };
export type KlubAccount = { klub_id: string; user_id: string; email: string; created_at: string };

/** Peta klub_id -> akun klub dalam cakupan (RPC klub_account_list; kosong bila migrasi 2300 belum ada). */
export async function fetchKlubAccounts(): Promise<Map<string, KlubAccount>> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("klub_account_list");
  return new Map(((data ?? []) as KlubAccount[]).map((a) => [a.klub_id, a]));
}

export async function fetchKlub(filters: KlubFilters, page: number, scope: string | null, accounts?: Map<string, KlubAccount>) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  let q = supabase
    .from("klub")
    .select("id, name, region, registered, created_by, athletes(count)")
    .order("region").order("name")
    .range(from, to);
  const region = scope ?? filters.region;
  if (region) q = q.eq("region", region);
  if (filters.q) q = q.ilike("name", likePattern(filters.q));
  if (filters.registered === "1") q = q.eq("registered", true);
  if (filters.registered === "0") q = q.eq("registered", false);
  if (accounts && (filters.account === "1" || filters.account === "0")) {
    const ids = Array.from(accounts.keys());
    if (filters.account === "1") q = ids.length ? q.in("id", ids) : q.eq("id", "00000000-0000-0000-0000-000000000000");
    else if (ids.length) q = q.not("id", "in", `(${ids.join(",")})`);
  }
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

export function renderKlubRows(rows: Row[], page: number, accounts: Map<string, KlubAccount>, role: Role, userId?: string, canCreateAccount = role === "superadmin") {
  const offset = (page - 1) * PAGE_SIZE;
  return rows.map((row, i) => {
    const acc = accounts.get(row.id);
    return (
    <RowLink key={row.id} href={`/admin/klub/${row.id}`} className={trClass}>
      <IndexTd n={offset + i + 1} />
      <Td className="font-medium text-slate-900">{row.name}</Td>
      <Td className="hidden md:table-cell">{row.region}</Td>
      <Td align="right" className="tabular-nums">{row.athletes?.[0]?.count ?? 0}</Td>
      <Td>{row.registered ? <Badge tone="success">Terdaftar</Badge> : <Badge>Belum</Badge>}</Td>
      <Td className="hidden lg:table-cell">
        {acc ? <span className="flex items-center gap-1.5"><Badge tone="info">Punya akun</Badge><span className="truncate text-[12px] text-slate-500" title={acc.email}>{acc.email}</span></span>
          : <span className="flex items-center gap-1.5"><Badge tone="warning">Belum ada akun</Badge>
              {role === "cabang" && !canCreateAccount ? <Link href={`/admin/pengajuan/new?type=club_account&klub=${row.id}`} className={buttonClass("secondary", "sm")} title="Ajukan pembuatan akun ke Pengurus Provinsi"><KeyRound className="h-3.5 w-3.5" /> Ajukan akun</Link> : null}
              {canCreateAccount ? <Link href={`/admin/akun?klub=${row.id}`} className={buttonClass("secondary", "sm")} title="Buat akun Pengurus Klub"><KeyRound className="h-3.5 w-3.5" /> Buat akun</Link> : null}
            </span>}
      </Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          <Link href={`/keanggotaan/${row.id}`} target="_blank" title="Lihat di situs" className={buttonClass("ghost", "sm", "px-2")}><ExternalLink className="h-3.5 w-3.5" /></Link>
          {role !== "cabang" || (row.created_by && row.created_by === userId) ? <>
            <Link href={`/admin/klub/${row.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
            <DeleteButton label={`${row.name} beserta semua atletnya`} action={deleteKlub.bind(null, row.id)} />
          </> : <Link href={`/admin/klub/${row.id}`} className={buttonClass("ghost", "sm")} title="Dibuat Pengurus Provinsi; hanya bisa dilihat"><Lock className="h-3.5 w-3.5" /> Lihat</Link>}
        </div>
      </Td>
    </RowLink>
    );
  });
}
