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
import { formatRupiah, KAS_TIPE, type KasRow } from "@/lib/validations/kas";
import { fmtDate } from "@/lib/datetime";
import { deleteKas, kasFileUrl } from "../actions";

export const metadata: Metadata = { title: "Transaksi Kas" };

export default async function KasDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("kas.manage");
  const { id } = await params;
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("kas_transactions").select("*, kas_files(id, path, name, size, mime)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as KasRow;
  const files = [...(r.kas_files ?? [])].sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));
  const masuk = r.tipe === "pemasukan";
  const meta: [string, React.ReactNode][] = [
    ["Tanggal", fmtDate(r.tanggal)],
    ["Tipe", <Badge key="t" tone={masuk ? "success" : "danger"}>{KAS_TIPE[r.tipe]}</Badge>],
    ["Jumlah", <span key="j" className={`font-semibold tabular-nums ${masuk ? "text-emerald-700" : "text-rose-700"}`}>{masuk ? "+" : "−"} {formatRupiah(Number(r.jumlah))}</span>],
    ["Kategori", r.kategori],
    ["PIC", r.pic || "–"],
    ["Nota", r.nota_url
      ? <a key="n" href={r.nota_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foni-navy underline underline-offset-2 hover:text-foni-orange">{r.nota_text || "Buka nota"} <ExternalLink className="h-3.5 w-3.5" /></a>
      : r.nota_text || "–"],
  ];
  return (
    <>
      <PageHeader
        title={r.keterangan}
        description={`${KAS_TIPE[r.tipe]} · ${r.kategori} · ${fmtDate(r.tanggal)}`}
        actions={<>
          <ButtonLink href="/admin/bendahara" variant="secondary"><ArrowLeft className="h-4 w-4" /> Buku kas</ButtonLink>
          <ButtonLink href={`/admin/bendahara/${r.id}/ubah`}><Pencil className="h-4 w-4" /> Ubah</ButtonLink>
          <ActionButton action={deleteKas.bind(null, r.id)} title="Hapus transaksi?" confirm="Transaksi dan buktinya dihapus, lalu spreadsheet Buku Kas diperbarui." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton>
        </>}
      />
      <SavedNotice show={Boolean(saved)} message="Transaksi tersimpan dan spreadsheet diperbarui." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="h-fit xl:col-span-1">
          <PanelHeader title="Detail transaksi" />
          <dl className="divide-y divide-slate-100 text-[13px]">
            {meta.map(([k, v]) => <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-4 py-2.5"><dt className="text-slate-500">{k}</dt><dd className="min-w-0 break-words text-slate-800">{v}</dd></div>)}
          </dl>
        </Panel>
        <Panel className="overflow-hidden xl:col-span-2">
          <PanelHeader title={`Bukti (${files.length})`} description={files.length ? "Pilih berkas untuk melihat pratinjau." : "Belum ada bukti. Tambahkan lewat Ubah."} />
          <ArchiveFileViewer files={files} urlAction={kasFileUrl} note="Tautan bukti bersifat sementara (1 jam) dan hanya untuk pemegang hak Kas Pengprov." />
        </Panel>
      </div>
      <AuditTrail row={r} className="mt-5 max-w-2xl" />
    </>
  );
}
