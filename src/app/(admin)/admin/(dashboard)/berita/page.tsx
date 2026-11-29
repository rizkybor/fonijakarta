import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { BERITA_CATEGORIES } from "@/lib/validations/berita";
import { fetchBerita, renderBeritaRows, type BeritaFilters } from "./data";
import { loadMoreBerita } from "./actions";

export const metadata: Metadata = { title: "Berita" };

export default async function AdminBeritaPage({
  searchParams,
}: {
  searchParams: Promise<BeritaFilters & { saved?: string }>;
}) {
  await requirePermission("berita.manage");
  const { saved, ...filters } = await searchParams;
  const first = await fetchBerita(filters, 1);
  const key = JSON.stringify(filters);

  return (
    <>
      <PageHeader
        title="Berita"
        description="Artikel di halaman Berita."
        actions={<ButtonLink href="/admin/berita/new"><Plus className="h-4 w-4" /> Tulis berita</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} message="Berita tersimpan." />

      <Panel>
        <FilterBar
          fields={[
            { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul…" },
            { name: "category", label: "Kategori", type: "select", options: BERITA_CATEGORIES.map((c) => ({ value: c, label: c })) },
            { name: "status", label: "Status", type: "select", options: [{ value: "published", label: "Terbit" }, { value: "draft", label: "Draf" }] },
            { name: "featured", label: "Sorotan", type: "select", options: [{ value: "1", label: "Sorotan utama" }] },
          ]}
        />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Judul</Th>
                <Th className="hidden md:table-cell">Kategori</Th>
                <Th className="hidden md:table-cell">Terbit</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={key}
              initial={{ rows: renderBeritaRows(first.rows, 1), hasMore: first.hasMore }}
              loadMore={loadMoreBerita.bind(null, filters)}
              colSpan={6}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/berita" noun="berita" createHref="/admin/berita/new" createLabel="Tulis berita" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
