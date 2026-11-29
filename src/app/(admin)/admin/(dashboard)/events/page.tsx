import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import ListEmpty from "@/components/admin/ListEmpty";
import { EVENT_CATEGORIES, EVENT_STATUSES } from "@/lib/validations/events";
import { fetchEvents, renderEventRows, type EventFilters } from "./data";
import { loadMoreEvents } from "./actions";

export const metadata: Metadata = { title: "Events" };

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<EventFilters & { saved?: string }>;
}) {
  await requirePermission("events.manage");
  const { saved, ...filters } = await searchParams;
  const first = await fetchEvents(filters, 1);

  return (
    <>
      <PageHeader
        title="Events"
        description="Jadwal kegiatan, kompetisi, dan workshop."
        actions={<ButtonLink href="/admin/events/new"><Plus className="h-4 w-4" /> Tambah event</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} />

      <Panel>
        <FilterBar
          fields={[
            { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul…" },
            { name: "time", label: "Waktu", type: "select", options: [{ value: "upcoming", label: "Akan datang" }, { value: "past", label: "Sudah lewat" }] },
            { name: "status", label: "Status", type: "select", options: EVENT_STATUSES.map((s) => ({ value: s.value, label: s.label })) },
            { name: "category", label: "Kategori", type: "select", options: EVENT_CATEGORIES.map((c) => ({ value: c, label: c })) },
          ]}
        />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Event</Th>
                <Th className="hidden md:table-cell">Tanggal</Th>
                <Th className="hidden lg:table-cell">Lokasi</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderEventRows(first.rows, 1), hasMore: first.hasMore }}
              loadMore={loadMoreEvents.bind(null, filters)}
              colSpan={6}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/events" noun="event" createHref="/admin/events/new" createLabel="Tambah event" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
