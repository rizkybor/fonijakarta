"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileText, Loader2, Paperclip, ShieldCheck, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { LEGAL_ACCEPT, LEGAL_MAX_BYTES, LEGAL_MAX_FILES, type LegalDoc } from "@/lib/klubLegal";
import { fmtDate } from "@/lib/datetime";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { useFileDrop, dropZoneTone } from "./useFileDrop";

const fmt = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * Dokumen legalitas klub. canManage: pengcab wilayahnya / pengprov (unggah & hapus); selain itu hanya lihat.
 * Berkas diunggah langsung ke bucket privat "dokumen" (legalitas/<klubId>/), lalu didaftarkan lewat server action.
 */
export default function KlubLegalDocs({
  klubId, docs, canManage, addAction, deleteAction,
}: {
  klubId: string;
  docs: LegalDoc[];
  canManage: boolean;
  addAction?: (klubId: string, file: { path: string; name: string }) => Promise<{ error?: string }>;
  deleteAction?: (klubId: string, docId: string) => Promise<{ error?: string }>;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const left = LEGAL_MAX_FILES - docs.length;

  async function onFiles(list: FileList | File[] | null) {
    if (!list || !addAction) return;
    setError(null);
    const files = Array.from(list);
    if (files.length > left) { setError(`Maksimal ${LEGAL_MAX_FILES} dokumen (sisa ${left}).`); return; }
    const supabase = createBrowserSupabase();
    for (const file of files) {
      const ext = LEGAL_ACCEPT[file.type];
      if (!ext) { setError(`${file.name}: format tidak didukung (PDF, JPG, PNG, WebP).`); continue; }
      if (file.size > LEGAL_MAX_BYTES) { setError(`${file.name}: ${fmt(file.size)}, melebihi 1,5 MB. Kompres dulu.`); continue; }
      setBusy((b) => b + 1);
      try {
        const path = `legalitas/${klubId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("dokumen").upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        const res = await addAction(klubId, { path, name: file.name });
        if (res.error) setError(`${file.name}: ${res.error}`);
      } catch (e) {
        setError(`${file.name}: ${e instanceof Error ? e.message : "gagal diunggah"}`);
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const { dragging, dropProps } = useFileDrop((f) => void onFiles(f), busy > 0 || !canManage || left <= 0);

  async function remove(doc: LegalDoc) {
    if (!deleteAction) return;
    const ok = await ask({ title: "Hapus dokumen legalitas?", description: `${doc.name} akan dihapus permanen.`, confirmLabel: "Hapus", tone: "danger" });
    if (!ok) return;
    start(async () => {
      const res = await deleteAction(klubId, doc.id);
      if (res.error) setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 p-4">
      {docs.length === 0 ? (
        <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span><b>Belum ada dokumen legalitas.</b> {canManage ? "Unggah Akta, SK, AD/ART atau Surat Keterangan Klub." : "Dokumen diunggah oleh Pengurus Cabang atau Pengurus Provinsi. Serahkan berkas legalitas klub Anda kepada pengurus cabang."}</span>
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-medium text-foni-navy underline-offset-2 hover:underline">{d.name}</a>
                : <span className="min-w-0 flex-1 truncate text-slate-800">{d.name}</span>}
              <span className="hidden shrink-0 text-slate-400 sm:inline">{fmtDate(d.created_at)}</span>
              <span className="shrink-0 tabular-nums text-slate-400">{fmt(d.size)}</span>
              {canManage ? <button type="button" disabled={pending} onClick={() => remove(d)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50" aria-label={`Hapus ${d.name}`}><Trash2 className="h-3.5 w-3.5" /></button> : null}
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        left > 0 ? (
          <label {...dropProps} className={`flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-md border border-dashed px-4 py-3 text-center text-[13px] text-slate-600 transition-colors ${dropZoneTone(dragging)}`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            <span className="font-medium">{busy ? `Mengunggah ${busy} berkas…` : dragging ? "Lepaskan untuk mengunggah" : "Pilih atau seret dokumen legalitas"}</span>
            <span className="text-[12px] text-slate-400">PDF, JPG, PNG, WebP · maks 1,5 MB/berkas · {docs.length}/{LEGAL_MAX_FILES}</span>
            <input ref={input} type="file" multiple accept={Object.keys(LEGAL_ACCEPT).join(",")} className="sr-only" disabled={busy > 0} onChange={(e) => onFiles(e.target.files)} />
          </label>
        ) : <p className="text-[12.5px] text-slate-500">Batas {LEGAL_MAX_FILES} dokumen tercapai. Hapus salah satu untuk mengganti.</p>
      ) : docs.length ? (
        <p className="flex items-center gap-1.5 text-[12px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5" /> Hanya Pengurus Cabang dan Pengurus Provinsi yang dapat mengubah dokumen ini.</p>
      ) : null}
      {error ? <p className="text-[12.5px] text-red-600">{error}</p> : null}
    </div>
  );
}
