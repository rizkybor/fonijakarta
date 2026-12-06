"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Check, ImagePlus, X } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import ImageUpload from "@/components/admin/ImageUpload";
import VideoUpload from "@/components/admin/VideoUpload";
import SubmitRow from "@/components/admin/SubmitRow";
import { Notice } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { HERO_KINDS, parseYoutubeId, type HeroKind, type HeroSettings } from "@/lib/validations/beranda";
import { saveHero, type HeroFormState } from "@/app/(admin)/admin/(dashboard)/beranda/actions";

export default function HeroForm({ initial }: { initial: HeroSettings }) {
  const [state, formAction, pending] = useActionState<HeroFormState, FormData>(saveHero, undefined);
  const [kind, setKind] = useState<HeroKind>(initial.kind);
  const [youtube, setYoutube] = useState(initial.youtube_id ? `https://www.youtube.com/watch?v=${initial.youtube_id}` : "");
  const [images, setImages] = useState<string[]>(initial.images);
  const [adding, setAdding] = useState(false);
  const fe = (state && "fieldErrors" in state ? state.fieldErrors : undefined) ?? {};
  const err = state && "error" in state ? state.error : undefined;
  const ok = state && "ok" in state && state.ok;
  const ytId = parseYoutubeId(youtube);
  const move = (i: number, d: -1 | 1) => setImages((arr) => { const n = [...arr]; const j = i + d; if (j < 0 || j >= n.length) return arr; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="images" value={images.join("\n")} />
      <div className="space-y-5 lg:col-span-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
          <h2 className="text-[13.5px] font-bold text-foni-navy">Jenis tampilan</h2>
          <p className="mb-3 text-[12.5px] text-slate-500">Pilih satu. Hanya jenis yang dipilih yang ditampilkan di beranda.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(Object.keys(HERO_KINDS) as HeroKind[]).map((k) => (
              <label key={k} className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] transition-colors", kind === k ? "border-foni-navy bg-foni-navy/[0.04] text-foni-navy" : "border-slate-200 hover:bg-slate-50")}>
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="mt-0.5 accent-foni-navy" />
                <span className="font-medium">{HERO_KINDS[k]}</span>
              </label>
            ))}
          </div>
          {fe.kind ? <p className="mt-2 text-[12.5px] text-red-600">{fe.kind}</p> : null}
        </div>

        {kind === "youtube" ? (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
            <FormField label="Tautan YouTube" htmlFor="youtube" error={fe.youtube} hint="Tempel tautan video (watch, youtu.be, atau shorts). Video diputar otomatis tanpa suara, pengunjung bisa mengaktifkan suara." required>
              <input id="youtube" name="youtube" className={inputClass} value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
            </FormField>
            {ytId ? <div className="overflow-hidden rounded-lg border border-slate-200 bg-black"><iframe src={`https://www.youtube.com/embed/${ytId}?mute=1&controls=1&rel=0`} title="Pratinjau" className="aspect-video w-full" allow="autoplay; encrypted-media" /></div> : null}
          </div>
        ) : null}

        {kind === "video" ? (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
            <FormField label="Video (1 berkas)" error={fe.video_url} hint="Diputar otomatis tanpa suara dan berulang, dengan tombol Putar/Jeda dan Aktifkan suara seperti sekarang." required>
              <VideoUpload name="video_url" defaultValue={initial.video_url ?? ""} />
            </FormField>
          </div>
        ) : null}

        {kind === "images" ? (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
            <div>
              <h2 className="text-[13.5px] font-bold text-foni-navy">Gambar ({images.length}/5)</h2>
              <p className="text-[12.5px] text-slate-500">Lanskap 21:9 disarankan (misalnya 2100×900 px). Satu gambar tampil statis; dua atau lebih berganti otomatis tiap 6 detik.</p>
            </div>
            {fe.images ? <p className="text-[12.5px] text-red-600">{fe.images}</p> : null}
            <ol className="space-y-2">
              {images.map((src, i) => (
                <li key={src} className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
                  <span className="w-5 text-center text-[12px] font-bold text-slate-400">{i + 1}</span>
                  <div className="relative h-14 w-28 shrink-0 overflow-hidden rounded-md bg-slate-100"><Image src={src} alt="" fill unoptimized className="object-cover" /></div>
                  <span className="min-w-0 flex-1 truncate text-[12px] text-slate-500">{src.split("/").pop()}</span>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Naikkan"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Turunkan"><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setImages((a) => a.filter((_, j) => j !== i))} className="rounded-md p-1.5 text-red-600 hover:bg-red-50" aria-label="Hapus"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ol>
            {images.length < 5 ? (
              adding ? (
                <div className="max-w-sm"><ImageUpload name="__new_image" folder="beranda" guide="hero" onChange={(u) => { if (u) { setImages((a) => (a.includes(u) || a.length >= 5 ? a : [...a, u])); setAdding(false); } }} /></div>
              ) : (
                <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-3.5 py-2 text-[12.5px] font-semibold text-foni-navy hover:bg-foni-navy/[0.04]"><ImagePlus className="h-4 w-4" /> Tambah gambar</button>
              )
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
        {ok ? <Notice tone="success"><span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" /> Tersimpan. Beranda sudah diperbarui.</span></Notice> : null}
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-[12.5px] text-slate-600 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-slate-400">Catatan</div>
          <ul className="list-disc space-y-1 pl-4">
            <li>Video YouTube paling ringan untuk situs; video unggahan memakai penyimpanan Supabase (maks 80 MB).</li>
            <li>Gambar maksimal 5 MB per berkas; urutan di daftar adalah urutan slide.</li>
            <li>Perubahan langsung tampil di beranda setelah disimpan.</li>
          </ul>
        </div>
        <SubmitRow pending={pending} cancelHref="/admin" error={err} label="Simpan tampilan beranda" />
      </div>
    </form>
  );
}
