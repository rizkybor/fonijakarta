import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { REGIONS } from "@/lib/regions";
import { MAP_FRESHNESS } from "@/lib/validations/peta";
import { fetchPeta, renderPetaRows, type PetaFilters } from "./data";
import { loadMorePeta } from "./actions";

export const metadata: Metadata = { title: "Galeri Peta" };

export default async function AdminPetaPage({
  searchParams,
}: {
  searchParams: Promise<PetaFilters & { saved?: string }>;
}) {
  const session = await requirePermission("peta.manage");
  const scope = regionScope(session);
  const { saved, ...filters } = await searchParams;
  const first = await fetchPeta(filters, 1, scope);

  const fields: FilterField[] = [
    { name: "q", label: "Cari nama peta", type: "search", placeholder: "Cari nama peta…" },
    ...(scope ? [] : [{ name: "region", label: "Wilayah", type: "select", options: REGIONS.map((r) => ({ value: r, label: r })) } as FilterField]),
    { name: "kebaruan", label: "Kebaruan", type: "select", options: MAP_FRESHNESS.map((s) => ({ value: s.value, label: s.label })) },
  ];

  return (
    <>
      <PageHeader
        title="Galeri peta"
        description={scope ? `Peta di wilayah ${scope}.` : "Koleksi peta orienteering di halaman Maps."}
        actions={<ButtonLink href="/admin/peta/new"><Plus className="h-4 w-4" /> Tambah peta</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} />

      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Peta</Th>
                <Th className="hidden md:table-cell">Wilayah</Th>
                <Th className="hidden md:table-cell">Skala</Th>
                <Th className="hidden lg:table-cell">Tahun</Th>
                <Th>Kebaruan</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderPetaRows(first.rows, 1, { role: session.role, userId: session.userId }), hasMore: first.hasMore }}
              loadMore={loadMorePeta.bind(null, filters)}
              colSpan={7}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/peta" noun="peta" createHref="/admin/peta/new" createLabel="Tambah peta" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
