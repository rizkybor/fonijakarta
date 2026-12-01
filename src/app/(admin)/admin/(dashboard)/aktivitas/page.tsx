import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { SelectAllBox, RowSelectBox } from "@/components/admin/BatchSelect";
import DeleteButton from "@/components/admin/DeleteButton";
import { ActivityRangeDelete, ActivitySelectionBar } from "@/components/admin/ActivityDeleteTools";
import { deleteActivity } from "./actions";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import { Badge, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { likePattern } from "@/lib/paging";
import { fmtDateTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Riwayat Aktivitas" };

/** Batas waktu untuk filter, dihitung di luar render komponen. */
function sinceIso(days: number) { const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString(); }
function startOfTodayIso() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }

type Row = { id: number; user_id: string | null; email: string | null; role: string | null; action: string; entity: string; entity_id: string | null; summary: string | null; changes: Record<string, { dari: unknown; ke: unknown }> | null; created_at: string };

const ENTITY_LABEL: Record<string, string> = {
  auth: "Autentikasi", berita: "Berita", events: "Event", galeripeta: "Peta", klub: "Klub", athletes: "Atlet", athlete_points: "Poin atlet", sdm_tersertifikasi: "Tenaga ahli", sdm_documents: "Dokumen tenaga ahli",
  pengurus: "Pengurus", partners: "Mitra", point_systems: "Sistem poin", admin_users: "Akun", change_requests: "Pengajuan atlet", submissions: "Pengajuan", submission_files: "Lampiran pengajuan",
  reports: "Laporan", report_files: "Lampiran laporan", archives: "Arsip", archive_files: "Berkas arsip", delegations: "Delegasi", delegation_categories: "Kategori delegasi", delegation_athletes: "Atlet delegasi", event_documents: "Dokumen event", announcements: "Pengumuman", activity_log: "Riwayat aktivitas", galeri_kegiatan: "Galeri kegiatan", kalender_kegiatan: "Kalender",
};
const ACTION_LABEL: Record<string, { label: string; tone: "info" | "success" | "warning" | "danger" | "neutral" }> = {
  insert: { label: "Tambah", tone: "success" }, update: { label: "Ubah", tone: "info" }, delete: { label: "Hapus", tone: "danger" }, login: { label: "Masuk", tone: "neutral" }, logout: { label: "Keluar", tone: "neutral" }, password_change: { label: "Ganti sandi", tone: "warning" }, password_reset: { label: "Reset sandi", tone: "warning" }, purge: { label: "Hapus riwayat", tone: "danger" },
};

export default async function AktivitasPage({ searchParams }: { searchParams: Promise<{ q?: string; action?: string; entity?: string; day?: string; page?: string }> }) {
  const session = await requirePermission("aktivitas.view");
  const canDelete = session.role === "superadmin";
  const { q, action, entity, day, page } = await searchParams;
  const p = Math.max(1, Number(page) || 1), size = 60;
  const qsFor = (n: number) => { const sp = new URLSearchParams(); if (q) sp.set("q", q); if (action) sp.set("action", action); if (entity) sp.set("entity", entity); if (day) sp.set("day", day); if (n > 1) sp.set("page", String(n)); const t = sp.toString(); return `/admin/aktivitas${t ? `?${t}` : ""}`; };
  const supabase = await createServerSupabase();
  let query = supabase.from("activity_log").select("*", { count: "exact" }).order("id", { ascending: false }).range((p - 1) * size, p * size - 1);
  if (q) query = query.or(`email.ilike.${likePattern(q)},summary.ilike.${likePattern(q)}`);
  if (action) query = query.eq("action", action);
  if (entity) query = query.eq("entity", entity);
  if (day === "today") query = query.gte("created_at", startOfTodayIso());
  if (day === "7d") query = query.gte("created_at", sinceIso(7));
  if (day === "30d") query = query.gte("created_at", sinceIso(30));
  const { data, error, count } = await query;
  // Halaman di luar jumlah data (mis. setelah hapus rentang/terpilih): pindah ke halaman terakhir yang ada
  if (error && p > 1 && (error.code === "PGRST103" || /range not satisfiable/i.test(error.message))) {
    let cq = supabase.from("activity_log").select("id", { count: "exact", head: true });
    if (q) cq = cq.or(`email.ilike.${likePattern(q)},summary.ilike.${likePattern(q)}`);
    if (action) cq = cq.eq("action", action);
    if (entity) cq = cq.eq("entity", entity);
    if (day === "today") cq = cq.gte("created_at", startOfTodayIso());
    if (day === "7d") cq = cq.gte("created_at", sinceIso(7));
    if (day === "30d") cq = cq.gte("created_at", sinceIso(30));
    const { count: n } = await cq;
    redirect(qsFor(Math.max(1, Math.ceil((n ?? 0) / size))));
  }
  const rows = (data ?? []) as Row[];
  const total = count ?? 0, pages = Math.max(1, Math.ceil(total / size));
  const fmt = (iso: string) => fmtDateTime(iso, { seconds: true });
  const fields: FilterField[] = [
    { name: "q", label: "Cari email atau ringkasan", type: "search", placeholder: "Cari email atau ringkasan…" },
    { name: "action", label: "Aksi", type: "select", options: Object.entries(ACTION_LABEL).map(([v, a]) => ({ value: v, label: a.label })) },
    { name: "entity", label: "Modul", type: "select", options: Object.entries(ENTITY_LABEL).map(([v, l]) => ({ value: v, label: l })) },
    { name: "day", label: "Waktu", type: "select", options: [{ value: "today", label: "Hari ini" }, { value: "7d", label: "7 hari" }, { value: "30d", label: "30 hari" }] },
  ];
  const qs = (n: number) => { const sp = new URLSearchParams(); if (q) sp.set("q", q); if (action) sp.set("action", action); if (entity) sp.set("entity", entity); if (day) sp.set("day", day); sp.set("page", String(n)); return `/admin/aktivitas?${sp}`; };

  return (
    <>
      <PageHeader title="Riwayat aktivitas" description={`Semua perubahan data dan login di website ini. ${total.toLocaleString("id-ID")} catatan.`} />
      {canDelete ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <ActivityRangeDelete action={action} entity={entity} actionLabel={action ? ACTION_LABEL[action]?.label : undefined} entityLabel={entity ? ENTITY_LABEL[entity] : undefined} />
        </div>
      ) : null}
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}
      <Panel>
        <FilterBar fields={fields} />
        <form>
        <TableWrap>
          <Table className="min-w-[760px]">
            <thead><tr>{canDelete ? <Th className="w-8 pr-0"><SelectAllBox label="Pilih semua di halaman ini" /></Th> : null}<Th align="right">No</Th><Th>Waktu</Th><Th>Akun</Th><Th>Aksi</Th><Th>Modul</Th><Th>Ringkasan</Th>{canDelete ? <Th /> : null}</tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={canDelete ? 8 : 6}><EmptyState icon={<History />} title="Belum ada catatan" description="Aktivitas akan tercatat otomatis saat data berubah." /></td></tr>
              ) : rows.map((r, i) => {
                const a = ACTION_LABEL[r.action] ?? { label: r.action, tone: "neutral" as const };
                const changed = r.changes ? Object.keys(r.changes) : [];
                return (
                  <tr key={r.id} className={trClass}>
                    {canDelete ? <Td className="w-8 pr-0">{r.action === "purge" ? null : <RowSelectBox id={String(r.id)} label={r.summary ?? `catatan ${r.id}`} />}</Td> : null}
                    <IndexTd n={(p - 1) * size + i + 1} />
                    <Td className="whitespace-nowrap tabular-nums text-[12.5px] text-slate-500">{fmt(r.created_at)}</Td>
                    <Td><span className="block max-w-[200px] truncate text-[12.5px] font-medium text-slate-800">{r.email ?? "sistem"}</span>{r.role ? <span className="block text-[11px] text-slate-400">{r.role}</span> : null}</Td>
                    <Td><Badge tone={a.tone}>{a.label}</Badge></Td>
                    <Td className="text-[12.5px]">{ENTITY_LABEL[r.entity] ?? r.entity}</Td>
                    <Td><span className="block max-w-[360px] truncate text-[13px] text-slate-800">{r.summary ?? r.entity_id ?? "–"}</span>{changed.length ? <span className="block max-w-[360px] truncate text-[11px] text-slate-400" title={changed.join(", ")}>Kolom: {changed.join(", ")}</span> : null}</Td>
                    {canDelete ? <Td align="right">{r.action === "purge" ? null : <DeleteButton label={`catatan ${fmt(r.created_at)}`} action={deleteActivity.bind(null, [r.id])} />}</Td> : null}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        {canDelete ? <ActivitySelectionBar /> : null}
        </form>
        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[12.5px] text-slate-500">
            <span>Halaman {p} dari {pages}</span>
            <span className="flex gap-2">{p > 1 ? <a href={qs(p - 1)} className="font-semibold text-foni-navy hover:underline">← Sebelumnya</a> : null}{p < pages ? <a href={qs(p + 1)} className="font-semibold text-foni-navy hover:underline">Berikutnya →</a> : null}</span>
          </div>
        ) : null}
      </Panel>
    </>
  );
}
