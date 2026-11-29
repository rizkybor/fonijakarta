import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireRole, regionScope } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { REGIONS } from "@/lib/regions";
import { fetchKlub, renderKlubRows, type KlubFilters } from "./data";
import { loadMoreKlub } from "./actions";

export const metadata: Metadata = { title: "Klub & Atlet" };

export default async function AdminKlubPage({
  searchParams,
}: {
  searchParams: Promise<KlubFilters & { saved?: string }>;
}) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { saved, ...filters } = await searchParams;
  const first = await fetchKlub(filters, 1, scope);

  const fields: FilterField[] = [
    { name: "q", label: "Cari klub", type: "search", placeholder: "Cari nama klub…" },
    ...(scope ? [] : [{ name: "region", label: "Wilayah", type: "select", options: REGIONS.map((r) => ({ value: r, label: r })) } as FilterField]),
    { name: "registered", label: "Status", type: "select", options: [{ value: "1", label: "Terdaftar" }, { value: "0", label: "Belum terdaftar" }] },
  ];

  return (
    <>
      <PageHeader
        title="Klub & atlet"
        description={scope ? `Klub di wilayah ${scope}. Buka klub untuk mengelola atlet.` : "Klub anggota dan atletnya. Buka klub untuk mengelola atlet."}
        actions={<ButtonLink href="/admin/klub/new"><Plus className="h-4 w-4" /> Tambah klub</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} />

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
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderKlubRows(first.rows, 1), hasMore: first.hasMore }}
              loadMore={loadMoreKlub.bind(null, filters)}
              colSpan={6}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/klub" noun="klub" createHref="/admin/klub/new" createLabel="Tambah klub" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
