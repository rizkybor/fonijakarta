import type { Metadata } from "next";
import { Plus, Inbox } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { REPORT_STATUS, REPORT_TYPES, TARGET_LABEL, type ReportRow } from "@/lib/validations/laporan";
import { likePattern } from "@/lib/paging";

export const metadata: Metadata = { title: "Laporan" };

export default async function LaporanPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; type?: string; view?: string }> }) {
  const session = await requireAdmin();
  const { q, status, type, view } = await searchParams;
  const canReview = session.role !== "klub";
  const supabase = await createServerSupabase();
  let query = supabase.from("reports").select("id, type, title, period_start, period_end, status, submitter_role, region, target_level, submitted_by, submitted_at, created_at, klub(name)").order("created_at", { ascending: false }).limit(100);
  if (q) query = query.ilike("title", likePattern(q));
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("type", type);
  if (view === "mine") query = query.eq("submitted_by", session.userId);
  if (view === "review") query = query.neq("submitted_by", session.userId);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as ReportRow[];
  const fmt = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  const desc = session.role === "klub" ? "Laporan klub Anda ke Pengurus Cabang wilayah." : session.role === "cabang" ? `Laporan dari klub di ${session.region} untuk ditinjau, dan laporan Anda ke Pengurus Provinsi.` : "Laporan dari cabang untuk ditinjau, dan laporan Pengurus Provinsi ke Pengurus Pusat.";

  const fields: FilterField[] = [
    { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul…" },
    ...(canReview ? [{ name: "view", label: "Tampilan", type: "select", options: [{ value: "mine", label: "Laporan saya" }, { value: "review", label: "Perlu saya tinjau" }] } as FilterField] : []),
    { name: "status", label: "Status", type: "select", options: Object.entries(REPORT_STATUS).map(([v, s]) => ({ value: v, label: s.label })) },
    { name: "type", label: "Jenis", type: "select", options: Object.entries(REPORT_TYPES).map(([v, t]) => ({ value: v, label: t.label })) },
  ];

  return (
    <>
      <PageHeader title="Laporan" description={desc} actions={<ButtonLink href="/admin/laporan/new"><Plus className="h-4 w-4" /> Buat laporan</ButtonLink>} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Laporan</Th><Th className="hidden md:table-cell">Dari</Th><Th className="hidden lg:table-cell">Ke</Th><Th className="hidden md:table-cell">Periode</Th><Th>Status</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Inbox />} title="Belum ada laporan" description="Buat laporan bulanan, kegiatan, tahunan, atau khusus." action={<ButtonLink href="/admin/laporan/new" size="sm">Buat laporan</ButtonLink>} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/laporan/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td><div className="font-medium text-slate-900">{r.title}</div><div className="text-[11.5px] leading-4 text-slate-400">{REPORT_TYPES[r.type]?.label}{r.submitted_by === session.userId ? " · laporan saya" : ""}</div></Td>
                  <Td className="hidden md:table-cell">{r.submitter_role === "klub" ? r.klub?.name ?? "Klub" : r.submitter_role === "cabang" ? `Cabang ${r.region}` : "Pengurus Provinsi"}</Td>
                  <Td className="hidden lg:table-cell">{TARGET_LABEL[r.target_level]}{r.target_level === "cabang" ? ` ${r.region}` : ""}</Td>
                  <Td className="hidden md:table-cell whitespace-nowrap">{fmt(r.period_start)} – {fmt(r.period_end)}</Td>
                  <Td><Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge></Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
