import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Pencil, Trash2 } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import ArchiveFileViewer from "@/components/admin/ArchiveFileViewer";
import SavedNotice from "@/components/admin/SavedNotice";
import AuditTrail from "@/components/admin/AuditTrail";
import { Badge, ButtonLink, Panel, PanelHeader } from "@/components/admin/ui";
import { ARCHIVE_CATEGORIES, CONFIDENTIALITY, type ArchiveRow } from "@/lib/validations/arsip";
import { fmtDate } from "@/lib/datetime";
import { deleteArchive } from "../actions";

export const metadata: Metadata = { title: "Arsip" };

/** Tampilan arsip (baca): metadata + pratinjau semua berkas. Ubah di /admin/arsip/[id]/ubah. */
export default async function ArsipDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("arsip.manage");
  const { id } = await params;
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("archives").select("*, archive_files(id, path, name, size, mime)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as ArchiveRow;
  const files = [...(r.archive_files ?? [])].sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));
  const total = files.reduce((n, f) => n + (f.size ?? 0), 0);
  const meta: [string, React.ReactNode][] = [
    ["Kategori", <Badge key="c" tone="info">{ARCHIVE_CATEGORIES[r.category]}</Badge>],
    ["Nomor dokumen", r.doc_number || "–"],
    ["Tanggal dokumen", r.doc_date ? fmtDate(r.doc_date) : "–"],
    ["Penerbit / pengirim", r.issuer || "–"],
    ["Tujuan / penerima", r.recipient || "–"],
    ["Kerahasiaan", r.confidentiality === "rahasia" ? <span key="k" className="inline-flex items-center gap-1 font-semibold text-amber-700"><Lock className="h-3.5 w-3.5" /> {CONFIDENTIALITY.rahasia}</span> : CONFIDENTIALITY[r.confidentiality] ?? r.confidentiality],
  ];
  return (
    <>
      <PageHeader
        title={r.title}
        description={`${ARCHIVE_CATEGORIES[r.category]}${r.doc_number ? ` · ${r.doc_number}` : ""} · ${files.length} berkas`}
        actions={<>
          <ButtonLink href="/admin/arsip" variant="secondary"><ArrowLeft className="h-4 w-4" /> Daftar arsip</ButtonLink>
          <ButtonLink href={`/admin/arsip/${r.id}/ubah`}><Pencil className="h-4 w-4" /> Ubah</ButtonLink>
          <ActionButton action={deleteArchive.bind(null, r.id)} title="Hapus arsip?" confirm="Metadata dan semua berkasnya dihapus dari penyimpanan." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton>
        </>}
      />
      <SavedNotice show={Boolean(saved)} message="Arsip tersimpan." />
      {r.confidentiality === "rahasia" ? <p className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-amber-700"><Lock className="h-3.5 w-3.5" /> Dokumen rahasia: hanya untuk Pengurus Provinsi, jangan dibagikan keluar.</p> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-1 h-fit">
          <PanelHeader title="Detail dokumen" />
          <dl className="divide-y divide-slate-100 text-[13px]">
            {meta.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-3 px-4 py-2.5"><dt className="text-slate-500">{k}</dt><dd className="min-w-0 break-words text-slate-800">{v}</dd></div>
            ))}
            {r.tags?.length ? <div className="grid grid-cols-[130px_1fr] gap-3 px-4 py-2.5"><dt className="text-slate-500">Tag</dt><dd className="flex flex-wrap gap-1">{r.tags.map((t) => <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] text-slate-600">#{t}</span>)}</dd></div> : null}
          </dl>
          {r.description ? <div className="border-t border-slate-100 px-4 py-3"><div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-slate-400">Keterangan</div><p className="whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">{r.description}</p></div> : null}
        </Panel>

        <Panel className="xl:col-span-2 overflow-hidden">
          <PanelHeader title={`Berkas (${files.length})`} description={`Total ${total >= 1024 * 1024 ? `${(total / 1024 / 1024).toFixed(1)} MB` : `${Math.round(total / 1024)} KB`}. Pilih berkas untuk melihat pratinjau.`} />
          <ArchiveFileViewer files={files} />
        </Panel>
      </div>
      <AuditTrail row={r} className="mt-5 max-w-2xl" />
    </>
  );
}
