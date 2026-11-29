import type { Metadata } from "next";
import { Plus, Archive, Lock } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { ARCHIVE_CATEGORIES, type ArchiveRow } from "@/lib/validations/arsip";
import { likePattern } from "@/lib/paging";

export const metadata: Metadata = { title: "Arsip" };

export default async function ArsipPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; year?: string }> }) {
  await requirePermission("arsip.manage");
  const { q, category, year } = await searchParams;
  const supabase = await createServerSupabase();
  let query = supabase.from("archives").select("id, title, category, doc_number, doc_date, issuer, recipient, tags, confidentiality, created_at, archive_files(count)").order("doc_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(200);
  if (q) query = query.or(`title.ilike.${likePattern(q)},doc_number.ilike.${likePattern(q)},issuer.ilike.${likePattern(q)},description.ilike.${likePattern(q)}`);
  if (category) query = query.eq("category", category);
  if (year && /^\d{4}$/.test(year)) query = query.gte("doc_date", `${year}-01-01`).lte("doc_date", `${year}-12-31`);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as (ArchiveRow & { archive_files: { count: number }[] })[];
  const thisYear = new Date().getFullYear();
  const fields: FilterField[] = [
    { name: "q", label: "Cari judul, nomor, penerbit", type: "search", placeholder: "Cari judul, nomor, penerbit…" },
    { name: "category", label: "Kategori", type: "select", options: Object.entries(ARCHIVE_CATEGORIES).map(([v, l]) => ({ value: v, label: l })) },
    { name: "year", label: "Tahun", type: "select", options: Array.from({ length: 8 }, (_, i) => String(thisYear + 1 - i)).map((y) => ({ value: y, label: y })) },
  ];
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "–");

  return (
    <>
      <PageHeader title="Arsip FONI DKI Jakarta" description="Dokumen organisasi: SK, surat, notulen, legalitas, kerja sama. Hanya Pengurus Provinsi." actions={<ButtonLink href="/admin/arsip/new"><Plus className="h-4 w-4" /> Tambah arsip</ButtonLink>} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Dokumen</Th><Th className="hidden md:table-cell">Kategori</Th><Th className="hidden lg:table-cell">Penerbit → Tujuan</Th><Th className="hidden md:table-cell">Tanggal</Th><Th align="right">Berkas</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Archive />} title="Belum ada arsip" description="Simpan SK, surat, notulen, dan dokumen penting lainnya di sini." action={<ButtonLink href="/admin/arsip/new" size="sm">Tambah arsip</ButtonLink>} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/arsip/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td>
                    <div className="flex items-center gap-1.5 font-medium text-slate-900">{r.confidentiality === "rahasia" ? <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Rahasia" /> : null}<span className="truncate">{r.title}</span></div>
                    <div className="text-[11.5px] leading-4 text-slate-400">{[r.doc_number, ...(r.tags ?? []).map((t) => `#${t}`)].filter(Boolean).join(" · ")}</div>
                  </Td>
                  <Td className="hidden md:table-cell"><Badge tone="info">{ARCHIVE_CATEGORIES[r.category]}</Badge></Td>
                  <Td className="hidden lg:table-cell">{[r.issuer, r.recipient].filter(Boolean).join(" → ") || "–"}</Td>
                  <Td className="hidden md:table-cell whitespace-nowrap">{fmt(r.doc_date)}</Td>
                  <Td align="right" className="tabular-nums">{r.archive_files?.[0]?.count ?? 0}</Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
