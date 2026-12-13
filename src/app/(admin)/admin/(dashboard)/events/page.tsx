import type { Metadata } from "next";
import { Award, Plus } from "lucide-react";
import { hasPermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import { ButtonLink, Notice, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import Link from "next/link";
import ListEmpty from "@/components/admin/ListEmpty";
import { APPROVAL_STATUSES, EVENT_CATEGORIES, EVENT_STATUSES } from "@/lib/validations/events";
import { countPendingReview, fetchEvents, renderEventRows, type EventFilters } from "./data";
import { requireEventsAccess } from "./access";
import { loadMoreEvents } from "./actions";

export const metadata: Metadata = { title: "Events" };

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<EventFilters & { saved?: string }>;
}) {
  const session = await requireEventsAccess();
  const { access } = session;
  const showPeserta = hasPermission(session, "peserta.manage");
  const { saved, ...filters } = await searchParams;
  const [first, pendingReview] = await Promise.all([fetchEvents(session, filters, 1), countPendingReview(session)]);
  const canCreate = access.full || access.own;
  const certSettings = access.full && (session.role === "superadmin" || session.role === "admin");
  const description = session.role === "klub"
    ? "Event yang diselenggarakan klub Anda. Event tampil di situs setelah disetujui Pengurus Cabang atau Provinsi."
    : session.role === "cabang"
      ? `Event Pengurus Cabang ${session.region ?? ""} dan event klub di wilayahnya. Event cabang disetujui Pengurus Provinsi; event klub Anda setujui di sini.`
      : access.full ? "Jadwal kegiatan, kompetisi, dan workshop. Event Pengurus Cabang/Klub tampil di situs setelah disetujui." : "Event Pengurus Cabang dan Klub yang menunggu atau sudah melalui persetujuan.";

  return (
    <>
      <PageHeader
        title="Events"
        description={description}
        actions={canCreate || certSettings ? (
          <div className="flex flex-wrap gap-2">
            {certSettings ? <ButtonLink href="/admin/events/sertifikat" variant="secondary"><Award className="h-4 w-4" /> Pengaturan sertifikat</ButtonLink> : null}
            {canCreate ? <ButtonLink href="/admin/events/new"><Plus className="h-4 w-4" /> Tambah event</ButtonLink> : null}
          </div>
        ) : undefined}
      />
      <SavedNotice show={Boolean(saved)} />
      {pendingReview > 0 && filters.approval !== "pending" ? (
        <div className="mb-4">
          <Notice tone="warning">
            <b>{pendingReview} event</b> menunggu persetujuan Anda. <Link href="/admin/events?approval=pending" className="font-semibold underline">Tampilkan</Link>
          </Notice>
        </div>
      ) : null}

      <Panel>
        <FilterBar
          fields={[
            { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul…" },
            { name: "time", label: "Waktu", type: "select", options: [{ value: "upcoming", label: "Akan datang" }, { value: "past", label: "Sudah lewat" }] },
            { name: "status", label: "Status", type: "select", options: EVENT_STATUSES.map((s) => ({ value: s.value, label: s.label })) },
            { name: "category", label: "Kategori", type: "select", options: EVENT_CATEGORIES.map((c) => ({ value: c, label: c })) },
            { name: "approval", label: "Persetujuan", type: "select", options: Object.entries(APPROVAL_STATUSES).map(([value, a]) => ({ value, label: a.label })) },
            ...(session.role === "klub" ? [] : [{ name: "owner", label: "Penyelenggara", type: "select" as const, options: [
              ...(access.full ? [{ value: "provinsi", label: "Pengurus Provinsi" }] : []),
              ...(session.role === "cabang" || access.full || access.review ? [{ value: "cabang", label: "Pengurus Cabang" }, { value: "klub", label: "Klub" }] : []),
            ] }]),
          ]}
        />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Event</Th>
                <Th className="hidden md:table-cell">Tanggal</Th>
                <Th className="hidden lg:table-cell">Penyelenggara</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderEventRows(session, first.rows, 1, showPeserta), hasMore: first.hasMore }}
              loadMore={loadMoreEvents.bind(null, filters)}
              colSpan={6}
              empty={<ListEmpty filtered={Object.values(filters).some(Boolean)} resetHref="/admin/events" noun="event" createHref={canCreate ? "/admin/events/new" : undefined} createLabel="Tambah event" />}
            />
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
