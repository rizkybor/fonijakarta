"use client";

import { useRef, useState } from "react";
import { Film, Loader2, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { useFileDrop, dropZoneTone } from "./useFileDrop";

const MAX_BYTES = 80 * 1024 * 1024;
const ALLOWED: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };

/** Unggah satu video ke bucket "video" folder beranda/, simpan URL publiknya di hidden input `name`. */
export default function VideoUpload({ name, defaultValue = "", error }: { name: string; defaultValue?: string; error?: string }) {
  const [url, setUrl] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setLocalError(null);
    if (!ALLOWED[file.type]) return setLocalError("Format harus MP4 atau WebM.");
    if (file.size > MAX_BYTES) return setLocalError("Ukuran maksimal 80 MB. Kompres dulu (1080p, H.264) agar ringan dimuat.");
    setUploading(true);
    try {
      const supabase = createBrowserSupabase();
      const path = `beranda/${crypto.randomUUID()}.${ALLOWED[file.type]}`;
      const { error: upErr } = await supabase.storage.from("video").upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
      if (upErr) throw upErr;
      setUrl(supabase.storage.from("video").getPublicUrl(path).data.publicUrl);
    } catch (e) { setLocalError(e instanceof Error ? e.message : "Gagal mengunggah video."); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }
  const message = localError ?? error;
  const { dragging, dropProps } = useFileDrop((f) => void onFile(f[0]), uploading);
  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={url} />
      {url ? (
        <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-black">
          <video src={url} className="aspect-video w-full" controls muted playsInline preload="metadata" />
          <button type="button" onClick={() => setUrl("")} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-white/95 text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-white" aria-label="Hapus video"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <label {...dropProps} className={`flex aspect-video w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed px-4 text-center text-slate-500 transition-colors ${dropZoneTone(dragging)}`}>
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Film className="h-5 w-5" />}
          <span className="text-[13.5px] font-medium">{uploading ? "Mengunggah video… (bisa beberapa menit)" : dragging ? "Lepaskan untuk mengunggah" : "Pilih atau seret video ke sini"}</span>
          <span className="text-[12px] text-slate-400">MP4 atau WebM, maks 80 MB. Disarankan 1080p, H.264, tanpa suara keras di awal.</span>
          <input ref={fileRef} type="file" accept="video/mp4,video/webm" className="sr-only" disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      )}
      {message ? <p className="text-[12.5px] text-red-600">{message}</p> : null}
    </div>
  );
}
