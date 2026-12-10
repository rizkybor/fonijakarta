"use client";

import { useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, Paperclip, Sheet, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { RESULT_ACCEPT, RESULT_MAX_BYTES, RESULT_MAX_COUNT, fmtSize, resultKind } from "@/lib/validations/results";
import ImageGuideNote from "./ImageGuideNote";
import { useFileDrop } from "./useFileDrop";

type Item = { path: string; name: string; size: number; mime: string };

/** Perkecil gambar besar di browser (sisi terpanjang 2000 px, JPEG/WebP) agar berkas ringan sebelum diunggah. */
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 700 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const type = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, type, 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, type === "image/webp" ? ".webp" : ".jpg"), { type });
  } catch { return file; }
}

/** Unggah banyak berkas hasil lomba ke bucket publik "hasil" folder events/<eventId>/. */
export default function ResultUpload({ eventId, name = "files" }: { eventId: string; name?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(list: FileList | File[] | null) {
    if (!list) return;
    setError(null);
    const files = Array.from(list);
    if (items.length + files.length > RESULT_MAX_COUNT) return setError(`Maksimal ${RESULT_MAX_COUNT} berkas sekali simpan.`);
    const supabase = createBrowserSupabase();
    await Promise.all(files.map(async (original) => {
      if (!RESULT_ACCEPT[original.type]) { setError(`${original.name}: format tidak didukung (PDF, JPG, PNG, WebP, CSV, XLS/XLSX).`); return; }
      setBusy((b) => b + 1);
      try {
        const file = await compressImage(original);
        if (file.size > RESULT_MAX_BYTES) throw new Error(`melebihi 2 MB (${fmtSize(file.size)}). Kompres atau pecah berkasnya.`);
        const path = `events/${eventId}/${crypto.randomUUID()}.${RESULT_ACCEPT[file.type]}`;
        const { error: upErr } = await supabase.storage.from("hasil").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
        if (upErr) throw upErr;
        setItems((it) => [...it, { path, name: original.name.slice(0, 120), size: file.size, mime: file.type }]);
      } catch (e) { setError(`${original.name}: ${e instanceof Error ? e.message : "gagal diunggah"}`); }
      finally { setBusy((b) => b - 1); }
    }));
    if (input.current) input.current.value = "";
  }
  async function remove(item: Item) {
    setItems((it) => it.filter((x) => x.path !== item.path));
    try { await createBrowserSupabase().storage.from("hasil").remove([item.path]); } catch {}
  }
  const { dragging, dropProps } = useFileDrop((f) => void onFiles(f), busy > 0);
  const Icon = (mime: string) => { const k = resultKind(mime); return k === "pdf" ? FileText : k === "image" ? ImageIcon : Sheet; };

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(items)} />
      <label {...dropProps} className={`flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-md border border-dashed px-4 py-4 text-[13px] transition-colors ${dragging ? "border-foni-navy bg-foni-navy/5 text-foni-navy ring-2 ring-foni-navy/15" : "border-slate-300 bg-white text-slate-600 hover:border-foni-navy/40 hover:bg-foni-navy/[0.03]"}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        <span className="font-medium">{busy ? `Mengunggah ${busy} berkas…` : dragging ? "Lepaskan untuk mengunggah" : "Pilih atau seret berkas hasil"}</span>
        <span className="text-[12px] text-slate-400">PDF, gambar, CSV/Excel · maks 2 MB/berkas · gambar besar dikompres otomatis</span>
        <input ref={input} type="file" multiple accept={Object.keys(RESULT_ACCEPT).join(",")} className="sr-only" disabled={busy > 0} onChange={(e) => onFiles(e.target.files)} />
      </label>
      <ImageGuideNote kind="hasil" />
      {items.length ? (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
          {items.map((it) => { const I = Icon(it.mime); return (
            <li key={it.path} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <I className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-slate-800">{it.name}</span>
              <span className="shrink-0 tabular-nums text-slate-400">{fmtSize(it.size)}</span>
              <button type="button" onClick={() => remove(it)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus ${it.name}`}><X className="h-3.5 w-3.5" /></button>
            </li>
          ); })}
        </ul>
      ) : null}
      {error ? <p className="text-[12.5px] text-red-600">{error}</p> : null}
    </div>
  );
}
