"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { FILE_ACCEPT, FILE_MAX_BYTES, FILE_MAX_COUNT, type SubmissionFile } from "@/lib/validations/submission";
import ImageGuideNote from "./ImageGuideNote";

type Item = Omit<SubmissionFile, "id"> & { id?: string };
const fmt = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`);

/**
 * Unggah beberapa lampiran ke bucket privat "dokumen" di folder <prefix>/<folder>/.
 * Maks 1,5 MB per file (dicek di klien dan ditegakkan server oleh batas bucket).
 * Daftar file dikirim sebagai JSON di hidden input `files`.
 */
export default function MultiFileUpload({ folder, initial = [], name = "files", prefix = "pengajuan", max = FILE_MAX_COUNT }: { folder: string; initial?: SubmissionFile[]; name?: string; prefix?: "pengajuan" | "events" | "laporan" | "arsip" | "sdm" | "kas" | "surat"; /** Batas jumlah file (bawaan 8; arsip 20). */ max?: number }) {
  const [items, setItems] = useState<Item[]>(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(list: FileList | File[] | null) {
    if (!list) return;
    setError(null);
    const files = Array.from(list);
    if (items.length + files.length > max) return setError(`Maksimal ${max} berkas (sudah ${items.length}, ditambah ${files.length}).`);
    const supabase = createBrowserSupabase();
    for (const file of files) {
      const ext = FILE_ACCEPT[file.type];
      if (!ext) { setError(`${file.name}: format tidak didukung (PDF, JPG, PNG, WebP, DOC/DOCX, XLS/XLSX).`); continue; }
      if (file.size > FILE_MAX_BYTES) { setError(`${file.name}: melebihi 1,5 MB (${fmt(file.size)}).`); continue; }
      setBusy((b) => b + 1);
      try {
        const path = `${prefix}/${folder}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("dokumen").upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        setItems((it) => [...it, { path, name: file.name.slice(0, 120), size: file.size, mime: file.type }]);
      } catch (e) {
        setError(`${file.name}: ${e instanceof Error ? e.message : "gagal diunggah"}`);
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (input.current) input.current.value = "";
  }

  async function remove(item: Item) {
    setItems((it) => it.filter((x) => x.path !== item.path));
    if (!item.id) { try { await createBrowserSupabase().storage.from("dokumen").remove([item.path]); } catch {} }
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(items)} />
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (busy === 0) void onFiles(Array.from(e.dataTransfer.files)); }}
        className={`flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-md border border-dashed px-4 py-4 text-center text-[13px] text-slate-600 transition-colors ${drag ? "border-foni-navy bg-foni-navy/5" : "border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100"}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        <span className="font-medium">{busy ? `Mengunggah ${busy} berkas…` : "Pilih atau seret beberapa berkas"}</span>
        <span className="text-[12px] text-slate-400">PDF, gambar, Word, Excel · maks 1,5 MB/file · {items.length}/{max} file</span>
        <input ref={input} type="file" multiple accept={Object.keys(FILE_ACCEPT).join(",")} className="sr-only" disabled={busy > 0} onChange={(e) => onFiles(e.target.files)} />
      </label>
      <ImageGuideNote kind="dokumen" />
      {items.length ? (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
          {items.map((it) => (
            <li key={it.path} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-slate-800">{it.name}</span>
              <span className="shrink-0 tabular-nums text-slate-400">{fmt(it.size)}</span>
              <button type="button" onClick={() => remove(it)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus ${it.name}`}><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-[12.5px] text-red-600">{error}</p> : null}
    </div>
  );
}
