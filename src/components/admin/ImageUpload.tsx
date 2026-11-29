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
}: {
  name: string;
  folder: "berita" | "events" | "maps" | "logos";
  defaultValue?: string;
  error?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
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
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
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
        <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <Image src={url} alt="" fill unoptimized className="object-cover" />
          <button
            type="button"
            onClick={() => setUrl("")}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow hover:bg-white"
            aria-label="Hapus gambar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center gap-2 w-full aspect-video rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 cursor-pointer hover:border-foni-navy hover:text-foni-navy transition-colors">
          {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <ImagePlus className="w-6 h-6" />}
          <span className="text-sm font-semibold">{uploading ? "Mengunggah..." : "Pilih gambar"}</span>
          <span className="text-xs text-slate-400">JPG, PNG, WebP, GIF, SVG. Maks 5 MB.</span>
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

      {message ? <p className="text-xs font-medium text-red-600">{message}</p> : null}
    </div>
  );
}
