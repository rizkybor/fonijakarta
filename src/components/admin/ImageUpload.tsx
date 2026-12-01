"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];

/**
 * Mengunggah gambar langsung ke bucket Storage "media" (RLS: hanya admin),
 * lalu menyimpan URL publiknya di hidden input `name`.
 */
export default function ImageUpload({
  name,
  folder,
  defaultValue,
  error,
  aspect = "video",
  onChange,
}: {
  name: string;
  folder: "berita" | "events" | "maps" | "logos" | "klub" | "beranda";
  defaultValue?: string;
  error?: string;
  /** Rasio pratinjau: "video" (default) atau "square". */
  aspect?: "video" | "square";
  /** Dipanggil saat URL berubah (unggah selesai / dihapus). */
  onChange?: (url: string) => void;
}) {
  const [url, setUrlState] = useState(defaultValue ?? "");
  const setUrl = (u: string) => { setUrlState(u); onChange?.(u); };
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setLocalError(null);
    if (!ALLOWED.includes(file.type)) return setLocalError("Format harus JPG, PNG, WebP, GIF, atau SVG.");
    if (file.size > MAX_BYTES) return setLocalError("Ukuran maksimal 5 MB.");

    setUploading(true);
    try {
      const supabase = createBrowserSupabase();
      const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };
      const ext = EXT[file.type] ?? "jpg";
      const path = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(path, file, { cacheControl: "31536000", upsert: false });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("media").getPublicUrl(path);
      setUrl(data.publicUrl);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const message = localError ?? error;

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={url} />

      {url ? (
        <div className={`relative w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${aspect === "square" ? "aspect-square" : "aspect-video"}`}>
          <Image src={url} alt="" fill unoptimized className="object-cover" />
          <button
            type="button"
            onClick={() => setUrl("")}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-white/95 text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-white"
            aria-label="Hapus gambar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className={`flex ${aspect === "square" ? "aspect-square" : "aspect-video"} w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 text-center text-slate-500 transition-colors hover:border-slate-400 hover:bg-slate-100`}>
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          <span className="text-[13.5px] font-medium">{uploading ? "Mengunggah..." : "Pilih gambar"}</span>
          <span className="text-[11.5px] leading-snug text-slate-400">JPG, PNG, WebP, GIF, SVG<br />Maks 5 MB</span>
          <input
            ref={fileRef}
            type="file"
            accept={ALLOWED.join(",")}
            className="sr-only"
            disabled={uploading}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
      )}

      {message ? <p className="text-[12.5px] text-red-600">{message}</p> : null}
    </div>
  );
}
