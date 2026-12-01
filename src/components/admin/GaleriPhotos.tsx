"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { photosOf, type GaleriPhoto } from "@/lib/galeri";

const MAX_SIDE = 2000;
const QUALITY = 0.82;
const MAX_INPUT = 25 * 1024 * 1024;

/** Perkecil foto di peramban (sisi terpanjang 2000 px, JPEG) agar unggah cepat dan storage hemat. */
async function compress(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", QUALITY));
  return blob && blob.size < file.size ? blob : file;
}

/**
 * Kelola foto album: unggah banyak sekaligus, keterangan, urutan, sampul, hapus.
 * Nilai disimpan di input tersembunyi `photos` (JSON) dan `cover`.
 */
export default function GaleriPhotos({ initial, initialCover, error }: { initial?: unknown; initialCover?: string | null; error?: string }) {
  const [photos, setPhotos] = useState<GaleriPhoto[]>(() => photosOf(initial));
  const [cover, setCover] = useState<string>(initialCover ?? "");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFiles(list: FileList | File[] | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    const tooBig = files.filter((f) => f.size > MAX_INPUT);
    const ok = files.filter((f) => f.size <= MAX_INPUT);
    setMsg(tooBig.length ? `${tooBig.length} berkas dilewati (lebih dari 25 MB).` : null);
    setBusy({ done: 0, total: ok.length });
    const supabase = createBrowserSupabase();
    const results: (GaleriPhoto | null)[] = new Array(ok.length).fill(null);
    let failed = 0, i = 0, firstErr = "";
    const worker = async () => {
      while (i < ok.length) {
        const idx = i++;
        try {
          const blob = await compress(ok[idx]);
          const ext = blob.type === "image/gif" ? "gif" : blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
          const path = `galeri/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage.from("media").upload(path, blob, { cacheControl: "31536000", upsert: false, contentType: blob.type || "image/jpeg" });
          if (upErr) throw upErr;
          results[idx] = { url: supabase.storage.from("media").getPublicUrl(path).data.publicUrl, caption: null };
        } catch (e) { failed++; if (!firstErr) firstErr = e instanceof Error ? e.message : String(e); }
        setBusy((b) => (b ? { ...b, done: b.done + 1 } : b));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const added = results.filter((x): x is GaleriPhoto => Boolean(x));
    setPhotos((p) => [...p, ...added]);
    setBusy(null);
    if (failed) setMsg(/row-level security/i.test(firstErr) ? `${failed} foto ditolak penyimpanan: izin folder galeri belum aktif. Jalankan migrasi 20261201003600_galeri_storage.sql.` : `${failed} foto gagal diunggah${firstErr ? ` (${firstErr})` : ""}. Coba lagi.`);
    if (fileRef.current) fileRef.current.value = "";
  }

  const move = (i: number, d: -1 | 1) => setPhotos((p) => { const n = [...p]; const j = i + d; if (j < 0 || j >= n.length) return p; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const remove = (i: number) => setPhotos((p) => { const url = p[i].url; if (cover === url) setCover(""); return p.filter((_, k) => k !== i); });
  const caption = (i: number, v: string) => setPhotos((p) => p.map((x, k) => (k === i ? { ...x, caption: v } : x)));
  const effectiveCover = cover || photos[0]?.url || "";

  return (
    <div className="space-y-3">
      <input type="hidden" name="photos" value={JSON.stringify(photos.map((p) => ({ url: p.url, caption: p.caption?.trim() || null })))} />
      <input type="hidden" name="cover" value={cover && photos.some((p) => p.url === cover) ? cover : ""} />

      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void onFiles(e.dataTransfer.files); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition ${drag ? "border-foni-navy bg-foni-navy/5" : "border-slate-300 bg-slate-50 hover:bg-slate-100"}`}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-foni-navy" /> : <ImagePlus className="h-5 w-5 text-slate-500" />}
        <span className="text-[13px] font-semibold text-slate-700">{busy ? `Mengunggah ${busy.done}/${busy.total}…` : "Pilih atau seret foto ke sini"}</span>
        <span className="text-[12px] text-slate-500">Bisa banyak sekaligus. Foto otomatis diperkecil (maks 2000 px) sebelum diunggah.</span>
        <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" disabled={Boolean(busy)} onChange={(e) => void onFiles(e.target.files)} />
      </label>
      {msg ? <p className="text-[12.5px] text-amber-700">{msg}</p> : null}
      {error ? <p className="text-[12.5px] font-medium text-red-600">{error}</p> : null}

      {photos.length ? (
        <>
          <p className="text-[12px] text-slate-500">{photos.length} foto. Urutan di sini = urutan di situs. Bintang = foto sampul{cover ? "" : " (bawaan: foto pertama)"}.</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {photos.map((p, i) => (
              <li key={p.url} className={`overflow-hidden rounded-lg border bg-white ${effectiveCover === p.url ? "border-foni-orange ring-2 ring-foni-orange/30" : "border-slate-200"}`}>
                <div className="relative aspect-[4/3] bg-slate-100">
                  <Image src={p.url} alt="" fill unoptimized sizes="240px" className="object-cover" />
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/55 px-1.5 text-[11px] font-semibold text-white">{i + 1}</span>
                  <button type="button" onClick={() => setCover(p.url)} aria-label="Jadikan sampul" title="Jadikan sampul" className={`absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-white/95 shadow-sm ${effectiveCover === p.url ? "text-foni-orange" : "text-slate-400 hover:text-slate-700"}`}>
                    <Star className="h-3.5 w-3.5" fill={effectiveCover === p.url ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="space-y-1.5 p-2">
                  <input value={p.caption ?? ""} onChange={(e) => caption(i, e.target.value)} placeholder="Keterangan (opsional)" maxLength={200} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[12.5px] focus:border-foni-navy focus:outline-none" aria-label={`Keterangan foto ${i + 1}`} />
                  <div className="flex items-center justify-between">
                    <span className="flex">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Geser ke kiri"><ArrowLeft className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Geser ke kanan"><ArrowRight className="h-3.5 w-3.5" /></button>
                    </span>
                    <button type="button" onClick={() => remove(i)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Hapus foto ${i + 1}`}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
