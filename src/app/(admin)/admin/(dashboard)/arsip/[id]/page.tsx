import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Trash2, Lock } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ArchiveForm from "@/components/admin/ArchiveForm";
import ActionButton from "@/components/admin/ActionButton";
import FileLink from "@/components/admin/FileLink";
import SavedNotice from "@/components/admin/SavedNotice";
import { Panel, PanelHeader } from "@/components/admin/ui";
import { ARCHIVE_CATEGORIES, type ArchiveRow } from "@/lib/validations/arsip";
import { deleteArchive, updateArchive } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Arsip" };

export default async function ArsipDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("arsip.manage");
  const { id } = await params;
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("archives").select("*, archive_files(id, path, name, size, mime)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as ArchiveRow;
  return (
    <>
      <PageHeader
        title={r.title}
        description={`${ARCHIVE_CATEGORIES[r.category]}${r.doc_number ? ` · ${r.doc_number}` : ""}${r.confidentiality === "rahasia" ? " · Rahasia" : ""}`}
        actions={<ActionButton action={deleteArchive.bind(null, r.id)} title="Hapus arsip?" confirm="Metadata dan semua berkasnya dihapus dari penyimpanan." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton>}
      />
      <SavedNotice show={Boolean(saved)} message="Arsip tersimpan." />
      <Panel className="mb-5">
        <PanelHeader title={`Berkas (${r.archive_files?.length ?? 0})`} description="Klik untuk membuka; tautan berlaku 1 jam." />
        <ul className="divide-y divide-slate-100 p-1">{(r.archive_files ?? []).map((f) => <li key={f.id}><FileLink path={f.path} name={f.name} size={f.size} /></li>)}</ul>
      </Panel>
      {r.confidentiality === "rahasia" ? <p className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-amber-700"><Lock className="h-3.5 w-3.5" /> Dokumen rahasia: tetap hanya bisa dibuka Pengurus Provinsi, jangan dibagikan keluar.</p> : null}
      <ArchiveForm action={updateArchive.bind(null, r.id)} initial={r} folder={r.folder} />
      <AuditTrail row={r} className="mt-5 max-w-2xl" />
    </>
  );
}
