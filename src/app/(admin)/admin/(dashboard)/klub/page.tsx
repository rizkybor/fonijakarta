import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { accountScope, regionScope, requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import ExportButtons from "@/components/admin/ExportButtons";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { REGIONS } from "@/lib/regions";
import { fetchKlub, fetchKlubAccounts, renderKlubRows, type KlubFilters } from "./data";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadMoreKlub } from "./actions";

export const metadata: Metadata = { title: "Klub & Atlet" };

export default async function AdminKlubPage({
  searchParams,
}: {
  searchParams: Promise<KlubFilters & { saved?: string }>;
}) {
  const session = await requirePermission("klub.manage");
  const scope = regionScope(session);
  const { saved, ...filters } = await searchParams;
  // Semua kueri jalan paralel; daftar klub hanya menunggu data akun bila filter "Akun klub" dipakai
  const supabase = await createServerSupabase();
  let countQ = supabase.from("klub").select("id", { count: "exact", head: true });
  if (scope) countQ = countQ.eq("region", scope);
  const accountsP = fetchKlubAccounts();
  const [accounts, first, { count: totalCount }] = await Promise.all([
    accountsP,
    filters.account ? accountsP.then((a) => fetchKlub(filters, 1, scope, a)) : fetchKlub(filters, 1, scope),
    countQ,
  ]);
  const totalKlub = totalCount ?? 0;
  const withAccount = accounts.size;

  const fields: FilterField[] = [
    { name: "q", label: "Cari klub", type: "search", placeholder: "Cari nama klub…" },
    ...(scope ? [] : [{ name: "region", label: "Wilayah", type: "select", options: REGIONS.map((r) => ({ value: r, label: r })) } as FilterField]),
    { name: "registered", label: "Status", type: "select", options: [{ value: "1", label: "Terdaftar" }, { value: "0", label: "Belum terdaftar" }] },
    { name: "account", label: "Akun klub", type: "select", options: [{ value: "1", label: "Sudah punya akun" }, { value: "0", label: "Belum punya akun" }] },
    { name: "legal", label: "Legalitas", type: "select", options: [{ value: "1", label: "Legalitas sudah" }, { value: "0", label: "Legalitas belum" }] },
  ];

  return (
    <>
      <PageHeader
        title="Klub & atlet"
        description={scope ? `Klub di wilayah ${scope}. Buka klub untuk mengelola atlet.` : "Klub anggota dan atletnya. Buka klub untuk mengelola atlet."}
        actions={<><ExportButtons params={{ q: filters.q, region: filters.region, registered: filters.registered, account: filters.account, legal: filters.legal }} /><ButtonLink href="/admin/klub/new"><Plus className="h-4 w-4" /> Tambah klub</ButtonLink></>}
      />
      <SavedNotice show={Boolean(saved)} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
        <KeyRound className="h-4 w-4 text-foni-orange" />
        <span><b className="text-foni-navy">{withAccount}</b> dari <b className="text-foni-navy">{totalKlub}</b> klub sudah punya akun Pengurus Klub{totalKlub - withAccount > 0 ? `, ${totalKlub - withAccount} belum` : ""}.</span>
        {session.role === "cabang" && totalKlub - withAccount > 0 ? <span className="text-slate-400">{accountScope(session) ? "Klik Buat akun pada klub yang belum punya akun." : "Klik Ajukan akun pada klub yang belum punya; akun dibuat setelah disetujui Pengurus Provinsi."}</span> : null}
        {totalKlub - withAccount > 0 ? <Link href="/admin/klub?account=0" className="font-semibold text-foni-navy hover:underline">Lihat yang belum</Link> : null}
      </div>

      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Klub</Th>
                <Th className="hidden md:table-cell">Wilayah</Th>
                <Th align="right">Atlet</Th>
                <Th>Status</Th>
                <Th className="hidden lg:table-cell">Akun klub</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderKlubRows(first.rows, 1, accounts, session.role, session.userId, accountScope(session) !== null), hasMore: first.hasMore }}
              loadMore={loadMoreKlub.bind(null, filters)}
              colSpan={7}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/klub" noun="klub" createHref="/admin/klub/new" createLabel="Tambah klub" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
