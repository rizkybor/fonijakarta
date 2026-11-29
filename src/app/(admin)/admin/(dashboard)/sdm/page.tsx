import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { BatchBar, SelectAllBox } from "@/components/admin/BatchSelect";
import { IdCard } from "lucide-react";
import { REGIONS } from "@/lib/regions";
import { SDM_ROLES } from "@/lib/validations/sdm";
import { fetchSdm, renderSdmRows, type SdmFilters } from "./data";
import { loadMoreSdm } from "./actions";

export const metadata: Metadata = { title: "SDM Tersertifikasi" };

export default async function AdminSdmPage({
  searchParams,
}: {
  searchParams: Promise<SdmFilters & { saved?: string }>;
}) {
  const session = await requirePermission("sdm.manage");
  const scope = regionScope(session);
  const { saved, ...filters } = await searchParams;
  const first = await fetchSdm(filters, 1, scope);

  const fields: FilterField[] = [
    { name: "q", label: "Cari nama atau klub", type: "search", placeholder: "Cari nama atau klub…" },
    { name: "role", label: "Peran", type: "select", options: SDM_ROLES.map((r) => ({ value: r.value, label: r.label })) },
    ...(scope ? [] : [{ name: "region", label: "Wilayah", type: "select", options: REGIONS.map((r) => ({ value: r, label: r })) } as FilterField]),
  ];

  return (
    <>
      <PageHeader
        title="SDM tersertifikasi"
        description={scope ? `Mapper, course planner, dan event adviser di ${scope}.` : "Mapper, course planner, dan event adviser bersertifikat per wilayah."}
        actions={<>
          {(scope ?? filters.region) ? <ButtonLink href={`/admin/sdm/kartu?region=${encodeURIComponent(scope ?? filters.region!)}&mode=zip`} variant="secondary" target="_blank"><IdCard className="h-4 w-4" /> FIDI semua {scope ?? filters.region}</ButtonLink> : null}
          <ButtonLink href="/admin/sdm/new"><Plus className="h-4 w-4" /> Tambah SDM</ButtonLink>
        </>}
      />
      <SavedNotice show={Boolean(saved)} />

      <Panel>
        <FilterBar fields={fields} />
        <form method="GET" action="/admin/sdm/kartu" target="_blank">
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="w-8 pr-0"><SelectAllBox /></Th>
                <Th align="right">No</Th>
                <Th>Nama</Th>
                <Th>Peran</Th>
                <Th className="hidden md:table-cell">Wilayah</Th>
                <Th className="hidden lg:table-cell">Klub</Th>
                <Th className="hidden lg:table-cell">Telepon</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderSdmRows(first.rows, 1, { role: session.role, userId: session.userId }), hasMore: first.hasMore }}
              loadMore={loadMoreSdm.bind(null, filters)}
              colSpan={8}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/sdm" noun="data SDM" createHref="/admin/sdm/new" createLabel="Tambah SDM" />}
            />
          </Table>
        </TableWrap>
        <BatchBar action="/admin/sdm/kartu" noun="tenaga ahli" />
        </form>
      </Panel>
    </>
  );
}
