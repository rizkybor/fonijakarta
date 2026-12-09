import type { Metadata } from "next";
import { Users, UserRound, Flag, Activity } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ExportButtons from "@/components/admin/ExportButtons";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import InfiniteTable from "@/components/admin/InfiniteTable";
import SortTh from "@/components/admin/SortTh";
import ListEmpty from "@/components/admin/ListEmpty";
import { BatchBar, SelectAllBox } from "@/components/admin/BatchSelect";
import { Notice, Panel, Table, TableWrap, Th } from "@/components/admin/ui";
import { REGIONS } from "@/lib/regions";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { fetchActivePointSystems } from "@/lib/points";
import AtletClassBreakdown from "@/components/admin/AtletClassBreakdown";
import { fetchClassCounts, fetchRecap, fetchRecapStats, recapScope, renderRecapRows, type AtletFilters } from "./data";
import { loadMoreRecap } from "./actions";

export const metadata: Metadata = { title: "Rekap Atlet" };

export default async function RekapAtletPage({ searchParams }: { searchParams: Promise<AtletFilters> }) {
  const session = await requirePermission("atlet.view");
  const filters = await searchParams;
  const scope = recapScope(session);
  const supabase = await createServerSupabase();
  const showRegion = !scope.region, showKlub = !scope.klubId;

  let error: string | null = null;
  let first = { rows: [] as Awaited<ReturnType<typeof fetchRecap>>["rows"], hasMore: false };
  let stats = { total: 0, male: 0, female: 0, active: 0, delegated: 0 };
  let classCounts: Awaited<ReturnType<typeof fetchClassCounts>> = {};
  let klubs: { id: string; name: string; region: string }[] = [];
  let systems: Awaited<ReturnType<typeof fetchActivePointSystems>> = [];
  try {
    let kq = supabase.from("klub").select("id, name, region").order("region").order("name");
    if (scope.region) kq = kq.eq("region", scope.region);
    const [r, s, k, sys, cc] = await Promise.all([fetchRecap(filters, 1, session), fetchRecapStats(filters, session), showKlub ? kq : Promise.resolve({ data: [] }), fetchActivePointSystems(supabase), fetchClassCounts(filters, session)]);
    first = r; stats = s; classCounts = cc; klubs = (k.data ?? []) as typeof klubs; systems = sys;
  } catch (e) { error = e instanceof Error ? e.message : "Gagal memuat"; }

  const fields: FilterField[] = [
    { name: "q", label: "Cari nama, klub, atau SI card", type: "search", placeholder: "Cari nama, klub, SI card…" },
    ...(showRegion ? [{ name: "region", label: "Wilayah", type: "select", options: REGIONS.map((r) => ({ value: r, label: r })) } as FilterField] : []),
    ...(showKlub ? [{ name: "klub", label: "Klub", type: "select", options: klubs.filter((k) => !filters.region || k.region === filters.region).map((k) => ({ value: k.id, label: showRegion && !filters.region ? `${k.name} · ${k.region}` : k.name })) } as FilterField] : []),
    { name: "gender", label: "Jenis kelamin", type: "select", options: [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }] },
    { name: "class", label: "Kelas", type: "select", options: ATHLETE_CLASSES.map((c) => ({ value: c, label: c })) },
    { name: "status", label: "Status", type: "select", options: [{ value: "active", label: "Aktif" }, { value: "inactive", label: "Nonaktif" }] },
    { name: "sort", label: "Urutkan", type: "select", options: [
      { value: "name", label: "Nama" }, { value: "class", label: "Kelas" }, { value: "age", label: "Usia" }, { value: "joined", label: "Bergabung" },
      ...(showKlub ? [{ value: "klub", label: "Klub" }] : []), ...(showRegion ? [{ value: "region", label: "Wilayah" }] : []),
      ...systems.map((s) => ({ value: `points:${s.id}`, label: `Poin ${s.name}` })), { value: "total", label: "Total poin" },
      { value: "delegasi", label: "Jumlah delegasi" }, { value: "rank", label: "Peringkat terbaik" }, { value: "updated", label: "Terakhir diubah" },
    ] },
    { name: "dir", label: "Arah", type: "select", options: [{ value: "asc", label: "Naik (A–Z, kecil–besar)" }, { value: "desc", label: "Turun (Z–A, besar–kecil)" }] },
  ];
  const sort = filters.sort ?? "name", dir = filters.dir === "desc" ? "desc" : "asc";
  const thProps = { current: sort, dir, params: filters as Record<string, string | undefined>, pathname: "/admin/atlet" } as const;
  const desc = scope.klubId ? `Seluruh atlet ${session.klubName ?? "klub Anda"}.` : scope.region ? `Seluruh atlet klub di ${scope.region}.` : "Seluruh atlet semua klub di DKI Jakarta.";
  const colSpan = 9 + systems.length + (showKlub ? 1 : 0);
  const filtered = Boolean(filters.q || filters.region || filters.klub || filters.gender || filters.class || filters.status);

  const tiles = [
    { label: "Total atlet", value: stats.total, icon: Users, hint: filters.region ?? scope.region ?? "DKI Jakarta" },
    { label: "Laki-laki / Perempuan", value: `${stats.male} / ${stats.female}`, icon: UserRound, hint: stats.total ? `${Math.round((stats.female / stats.total) * 100)}% perempuan` : "–" },
    { label: "Aktif", value: stats.active, icon: Activity, hint: `${stats.total - stats.active} nonaktif` },
    { label: "Pernah delegasi", value: stats.delegated, icon: Flag, hint: "mewakili FONI DKI" },
  ];

  return (
    <>
      <PageHeader title="Rekap atlet" description={desc} actions={<ExportButtons base="/admin/atlet/export" xlsxTitle="Unduh Excel sesuai filter & urutan yang aktif" params={filters as Record<string, string | undefined>} />} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error}. Pastikan migrasi database (lihat supabase/README.md) sudah dijalankan.</Notice></div> : null}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, hint }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
              <Icon className="h-4 w-4 text-foni-orange" />
            </div>
            <div className="font-display mt-1 text-[22px] leading-none text-foni-navy tabular-nums">{value}</div>
            <div className="mt-1 truncate text-[11.5px] text-slate-400">{hint}</div>
          </div>
        ))}
      </div>

      {!error ? <AtletClassBreakdown counts={classCounts} params={filters as Record<string, string | undefined>} active={filters.class} /> : null}

      <Panel>
        <FilterBar fields={fields} />
        <form method="GET" action="/admin/atlet/kartu" target="_blank">
        <TableWrap>
          <Table className="min-w-[760px]">
            <thead>
              <tr>
                <Th className="w-8 pr-0"><SelectAllBox /></Th>
                <Th align="right">No</Th>
                <SortTh label="Atlet" sortKey="name" {...thProps} />
                <SortTh label="Kelas" sortKey="class" {...thProps} />
                <SortTh label="Usia" sortKey="age" {...thProps} />
                {showKlub ? <SortTh label="Klub" sortKey="klub" className="hidden md:table-cell" {...thProps} /> : null}
                <Th className="hidden lg:table-cell">Status</Th>
                {systems.map((s) => <SortTh key={s.id} label={s.name} sortKey={`points:${s.id}`} align="right" defaultDir="desc" className="hidden sm:table-cell" {...thProps} />)}
                <SortTh label="Delegasi" sortKey="delegasi" align="right" defaultDir="desc" className="hidden lg:table-cell" {...thProps} />
                <SortTh label="Bergabung" sortKey="joined" className="hidden xl:table-cell" {...thProps} />
                <Th />
              </tr>
            </thead>
            <InfiniteTable
              key={JSON.stringify(filters)}
              initial={{ rows: renderRecapRows(first.rows, 1, systems, showRegion, showKlub), hasMore: first.hasMore }}
              loadMore={loadMoreRecap.bind(null, filters)}
              colSpan={colSpan}
              empty={<ListEmpty filtered={filtered} resetHref="/admin/atlet" noun="atlet" description={scope.klubId ? "Ajukan atlet dari menu Klub saya." : "Tambahkan atlet dari menu Klub & atlet."} />}
            />
          </Table>
        </TableWrap>
        <BatchBar action="/admin/atlet/kartu" noun="atlet" />
        </form>
      </Panel>
      <p className="mt-2 text-[12px] text-slate-400">Centang atlet untuk mengunduh FIDI sekaligus: ZIP berisi PDF per orang (folder wilayah/klub, nama file otomatis), atau satu PDF gabungan untuk dicetak.</p>
    </>
  );
}
