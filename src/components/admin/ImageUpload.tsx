"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { compressImage, extOf } from "@/lib/compressImage";
import { IMAGE_GUIDES, guideWarning, type GuideKind } from "@/lib/imageGuides";
import ImageGuideNote from "./ImageGuideNote";
import { useFileDrop, dropZoneTone } from "./useFileDrop";

/** Folder foto (bukan logo transparan) yang diperkecil otomatis sebelum diunggah. */
const COMPRESS_FOLDERS = new Set(["berita", "events", "beranda"]);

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
  guide,
  onChange,
}: {
  name: string;
  folder: "berita" | "events" | "maps" | "logos" | "klub" | "beranda";
  defaultValue?: string;
  error?: string;
  /** Rasio pratinjau: "video" (default) atau "square". */
  aspect?: "video" | "square";
  /** Panduan ukuran + pratinjau berbentuk asli (banner 4:1 dengan area aman, foto berpotongan bulat, logo persegi). */
  guide?: GuideKind;
  /** Dipanggil saat URL berubah (unggah selesai / dihapus). */
  onChange?: (url: string) => void;
}) {
  const [url, setUrlState] = useState(defaultValue ?? "");
  const setUrl = (u: string) => { setUrlState(u); onChange?.(u); };
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const g = guide ? IMAGE_GUIDES[guide] : null;
  const BOX: Partial<Record<GuideKind, string>> = { banner: "aspect-[4/1]", logo: "aspect-square", foto: "aspect-square", berita: "aspect-video", event: "aspect-video", peta: "aspect-[4/3]", pengumuman: "aspect-[3/1]", mitra: "aspect-[3/1]", hero: "aspect-[21/9]" };
  const box = (guide && BOX[guide]) || (aspect === "square" ? "aspect-square" : "aspect-video");
  const boxWidth = guide === "foto" || guide === "logo" ? "max-w-[220px]" : guide === "mitra" ? "max-w-[320px]" : "";
  const contain = guide === "logo" || guide === "mitra" || guide === "peta";

  async function onFile(file: File | undefined) {
    if (!file) return;
    setLocalError(null);
    if (!ALLOWED.includes(file.type)) return setLocalError("Format harus JPG, PNG, WebP, GIF, atau SVG.");
    if (file.size > MAX_BYTES) return setLocalError("Ukuran maksimal 5 MB.");
    setWarn(null);
    if (guide && file.type !== "image/svg+xml") {
      // Baca dimensi untuk peringatan panduan (tidak memblokir unggahan)
      const objUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => { setWarn(guideWarning(guide, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(objUrl); };
      img.onerror = () => URL.revokeObjectURL(objUrl);
      img.src = objUrl;
    }

    setUploading(true);
    try {
      const supabase = createBrowserSupabase();
      // Foto berita/event/beranda: perkecil (sisi terpanjang 2400 px, JPEG) bila lebih dari 700 KB
      const body: Blob = COMPRESS_FOLDERS.has(folder) && file.size > 700 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type) ? await compressImage(file, 2400, 0.85) : file;
      const path = `${folder}/${crypto.randomUUID()}.${extOf(body.type || file.type)}`;
      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(path, body, { cacheControl: "31536000", upsert: false, contentType: body.type || file.type });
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
  const { dragging, dropProps } = useFileDrop((files) => void onFile(files[0]), uploading);

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={url} />

      {url ? (
        <div className={`relative w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${box} ${boxWidth}`}>
          <Image src={url} alt="" fill unoptimized className={contain ? `object-contain ${guide === "peta" ? "bg-slate-100" : "bg-white p-3"}` : "object-cover"} />
          {guide === "banner" ? (
            <>
              {/* Area aman: bagian tengah yang terlihat di ponsel dan layar lebar */}
              <div className="pointer-events-none absolute inset-y-[14%] left-[22%] right-[22%] rounded border-2 border-dashed border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"><span className="absolute left-1 top-0.5 rounded bg-black/55 px-1 text-[10px] font-semibold text-white">area aman</span></div>
              {/* Posisi logo klub yang menutupi pojok kiri bawah */}
              <div className="pointer-events-none absolute bottom-[-18%] left-[3%] aspect-square h-[55%] rounded-lg border-2 border-white bg-white/70 shadow"><span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-600">logo</span></div>
            </>
          ) : null}
          {guide === "hero" ? (
            /* Area aman: potongan 4:3 di ponsel */
            <div className="pointer-events-none absolute inset-y-[4%] left-[21.5%] right-[21.5%] rounded border-2 border-dashed border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"><span className="absolute left-1 top-0.5 rounded bg-black/55 px-1 text-[10px] font-semibold text-white">area aman (ponsel 4:3)</span></div>
          ) : null}
          {guide === "event" || guide === "berita" ? (
            /* Area aman: potongan pipih di halaman event / kotak di daftar berita ponsel */
            <div className={`pointer-events-none absolute rounded border-2 border-dashed border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.25)] ${guide === "event" ? "inset-x-[3%] inset-y-[18%]" : "inset-y-[4%] left-[22%] right-[22%]"}`}><span className="absolute left-1 top-0.5 rounded bg-black/55 px-1 text-[10px] font-semibold text-white">area aman</span></div>
          ) : null}
          {guide === "foto" ? <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(15,23,42,0.45)] ring-2 ring-white/90" /> : null}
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
        <label
          {...dropProps}
          className={`flex w-full ${boxWidth} cursor-pointer items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center text-slate-500 transition-colors ${guide === "foto" || guide === "logo" ? box : "min-h-[132px]"} ${dropZoneTone(dragging)}`}
        >
          <span className="flex flex-col items-center gap-1.5">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${dragging ? "bg-foni-navy/10" : "bg-white ring-1 ring-slate-200"}`}>
              {uploading ? <Loader2 className="h-5 w-5 animate-spin text-foni-navy" /> : <ImagePlus className="h-5 w-5 text-slate-500" />}
            </span>
            <span className="text-[13.5px] font-semibold text-slate-700">
              {uploading ? "Mengunggah..." : dragging ? "Lepaskan untuk mengunggah" : <>Seret gambar ke sini atau <span className="text-foni-navy underline underline-offset-2">pilih berkas</span></>}
            </span>
            <span className="text-[12px] leading-snug text-slate-400">{g ? `Ideal ${g.ideal} · maks 5 MB` : "JPG, PNG, WebP, GIF, SVG · maks 5 MB"}</span>
          </span>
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
      {warn ? <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-800">{warn} Gambar tetap terunggah; ganti bila hasilnya kurang pas.</p> : null}
      {guide ? <ImageGuideNote kind={guide} /> : null}
    </div>
  );
}
