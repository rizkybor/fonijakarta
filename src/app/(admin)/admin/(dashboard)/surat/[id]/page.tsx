import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import ArchiveFileViewer from "@/components/admin/ArchiveFileViewer";
import SavedNotice from "@/components/admin/SavedNotice";
import AuditTrail from "@/components/admin/AuditTrail";
import { Badge, ButtonLink, Panel, PanelHeader } from "@/components/admin/ui";
import { JENIS_SURAT, SURAT_KATEGORI, formatTanggalId, nomorSurat, type SuratRow } from "@/lib/validations/surat";
import { deleteSurat, suratFileUrl } from "../actions";

export const metadata: Metadata = { title: "Surat" };

export default async function SuratDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("surat.manage");
  const { id } = await params;
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("surat").select("*, surat_files(id, path, name, size, mime)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as SuratRow;
  const files = [...(r.surat_files ?? [])].sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));
  const dash = (v: string | null | undefined) => (v && v.trim() ? v : "–");
  const meta: [string, React.ReactNode][] = [
    ["Nomor surat", <span key="n" className="font-mono font-semibold text-foni-navy">{nomorSurat(r)}</span>],
    ["Kategori", <Badge key="k" tone={r.kategori === "internal" ? "info" : r.kategori === "eksternal" ? "success" : "neutral"}>{SURAT_KATEGORI[r.kategori].label}</Badge>],
    ["Jenis", r.jenis ? `${r.jenis}${JENIS_SURAT[r.jenis] ? ` · ${JENIS_SURAT[r.jenis]}` : ""}` : "–"],
    ["Tanggal keluar", r.tanggal ? formatTanggalId(r.tanggal) : dash(r.tanggal_text)],
    ["Ditujukan kepada", dash(r.ditujukan)],
    ["Instansi tertuju", dash(r.instansi)],
    ["PIC FU (kontak)", dash(r.pic_kontak)],
    ["A.N FU", dash(r.an_fu)],
    ["Lampiran", dash(r.lampiran)],
    ["Keterangan", dash(r.keterangan)],
    ["Link", r.link_url
      ? <a key="l" href={r.link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foni-navy underline underline-offset-2 hover:text-foni-orange">{r.link_text || "Buka tautan"} <ExternalLink className="h-3.5 w-3.5" /></a>
      : dash(r.link_text)],
  ];
  return (
    <>
      <PageHeader
        title={r.perihal}
        description={`${nomorSurat(r)} · ${SURAT_KATEGORI[r.kategori].label}`}
        actions={<>
          <ButtonLink href={`/admin/surat?kategori=${r.kategori}`} variant="secondary"><ArrowLeft className="h-4 w-4" /> Daftar surat</ButtonLink>
          <ButtonLink href={`/admin/surat/${r.id}/ubah`}><Pencil className="h-4 w-4" /> Ubah</ButtonLink>
          <ActionButton action={deleteSurat.bind(null, r.id)} title="Hapus surat?" confirm="Surat dan berkasnya dihapus, lalu spreadsheet Surat-surat diperbarui." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton>
        </>}
      />
      <SavedNotice show={Boolean(saved)} message="Surat tersimpan dan spreadsheet diperbarui." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="h-fit xl:col-span-1">
          <PanelHeader title="Detail surat" />
          <dl className="divide-y divide-slate-100 text-[13px]">
            {meta.map(([k, v]) => <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-4 py-2.5"><dt className="text-slate-500">{k}</dt><dd className="min-w-0 whitespace-pre-line break-words text-slate-800">{v}</dd></div>)}
          </dl>
        </Panel>
        <Panel className="overflow-hidden xl:col-span-2">
          <PanelHeader title={`Berkas (${files.length})`} description={files.length ? "Pilih berkas untuk melihat pratinjau." : "Belum ada berkas di SISDAT. Tambahkan lewat Ubah, atau gunakan Link."} />
          <ArchiveFileViewer files={files} urlAction={suratFileUrl} note="Tautan berkas bersifat sementara (1 jam) dan hanya untuk pemegang hak Surat." />
        </Panel>
      </div>
      <AuditTrail row={r} className="mt-5 max-w-2xl" />
    </>
  );
}
