import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Inbox, AlertTriangle } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { SUBMISSION_STATUS, SUBMISSION_TYPES, type SubmissionRow } from "@/lib/validations/submission";
import { likePattern } from "@/lib/paging";

export const metadata: Metadata = { title: "Pengajuan" };

export default async function PengajuanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string; view?: string }>;
}) {
  const session = await requireAdmin();
  const { q, status, type, view } = await searchParams;
  const canSubmit = session.role === "klub" || session.role === "cabang";
  const canReview = session.role !== "klub";
  const supabase = await createServerSupabase();

  let query = supabase.from("submissions").select("id, type, title, priority, due_date, status, submitter_role, region, target_level, submitted_by, submitted_at, klub(name)")
    .order("submitted_at", { ascending: false }).limit(100);
  if (q) query = query.ilike("title", likePattern(q));
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("type", type);
  if (view === "mine") query = query.eq("submitted_by", session.userId);
  if (view === "review") query = query.neq("submitted_by", session.userId);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as SubmissionRow[];
  const fmt = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

  const fields: FilterField[] = [
    { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul…" },
    ...(canSubmit && canReview ? [{ name: "view", label: "Tampilan", type: "select", options: [{ value: "mine", label: "Pengajuan saya" }, { value: "review", label: "Perlu saya tinjau" }] } as FilterField] : []),
    { name: "status", label: "Status", type: "select", options: Object.entries(SUBMISSION_STATUS).map(([v, s]) => ({ value: v, label: s.label })) },
    { name: "type", label: "Jenis", type: "select", options: Object.entries(SUBMISSION_TYPES).map(([v, t]) => ({ value: v, label: t.label })) },
  ];

  return (
    <>
      <PageHeader
        title="Pengajuan"
        description={session.role === "klub" ? "Ajukan kegiatan, peta, sertifikasi, atau permohonan lain ke pengurus cabang." : session.role === "cabang" ? `Pengajuan dari klub di ${session.region} untuk ditinjau, dan pengajuan Anda ke Pengurus Provinsi.` : "Pengajuan dari cabang untuk ditinjau Pengurus Provinsi, serta pantauan pengajuan klub."}
        actions={canSubmit ? <ButtonLink href="/admin/pengajuan/new"><Plus className="h-4 w-4" /> Buat pengajuan</ButtonLink> : undefined}
      />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}

      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Pengajuan</Th>
                <Th className="hidden md:table-cell">Dari</Th>
                <Th className="hidden lg:table-cell">Ke</Th>
                <Th className="hidden md:table-cell">Diajukan</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Inbox />} title="Belum ada pengajuan" description={canSubmit ? "Buat pengajuan pertama Anda." : "Pengajuan yang masuk akan tampil di sini."} action={canSubmit ? <ButtonLink href="/admin/pengajuan/new" size="sm">Buat pengajuan</ButtonLink> : undefined} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/pengajuan/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td>
                    <div className="flex items-center gap-1.5 font-medium text-slate-900">
                      {r.priority === "urgent" ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-foni-orange" aria-label="Mendesak" /> : null}
                      <span className="truncate">{r.title}</span>
                    </div>
                    <div className="text-[11.5px] leading-4 text-slate-400">{SUBMISSION_TYPES[r.type]?.label}{r.due_date ? ` · sebelum ${fmt(r.due_date)}` : ""}</div>
                  </Td>
                  <Td className="hidden md:table-cell">{r.submitter_role === "klub" ? r.klub?.name ?? "Klub" : `Cabang ${r.region}`}</Td>
                  <Td className="hidden lg:table-cell">{r.target_level === "cabang" ? `Cabang ${r.region}` : "Pengurus Provinsi"}</Td>
                  <Td className="hidden md:table-cell whitespace-nowrap">{fmt(r.submitted_at)}</Td>
                  <Td><Badge tone={SUBMISSION_STATUS[r.status].tone}>{SUBMISSION_STATUS[r.status].label}</Badge></Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
      {canReview ? <p className="mt-3 text-[12px] text-slate-400">Pengajuan perubahan data atlet dari akun klub ditinjau di menu <Link href="/admin/persetujuan" className="underline">Persetujuan</Link>.</p> : null}
    </>
  );
}
