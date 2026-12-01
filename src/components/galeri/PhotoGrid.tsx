"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GaleriPhoto } from "@/lib/galeri";

/** Grid foto (masonry) + penampil layar penuh: panah, keyboard, geser di ponsel. */
export default function PhotoGrid({ photos, title }: { photos: GaleriPhoto[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const startX = useRef<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const go = useCallback((d: number) => setOpen((i) => (i == null ? i : (i + d + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, close, go]);

  const cur = open == null ? null : photos[open];

  return (
    <>
      <ul className="columns-2 gap-2 sm:gap-3 md:columns-3 lg:columns-4">
        {photos.map((p, i) => (
          <li key={p.url} className="mb-2 break-inside-avoid sm:mb-3">
            <button type="button" onClick={() => setOpen(i)} className="group block w-full overflow-hidden rounded-lg bg-slate-200 text-left" aria-label={`Buka foto ${i + 1}${p.caption ? `: ${p.caption}` : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rasio asli foto dipertahankan untuk tata letak masonry */}
              <img src={p.url} alt={p.caption ?? `${title}, foto ${i + 1}`} loading={i < 8 ? "eager" : "lazy"} decoding="async" className="block h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]" />
            </button>
          </li>
        ))}
      </ul>

      {cur ? (
        <div className="fixed inset-0 z-[60] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label={`Foto ${open! + 1} dari ${photos.length}`}
          onPointerDown={(e) => { startX.current = e.clientX; }}
          onPointerUp={(e) => { if (startX.current == null) return; const dx = e.clientX - startX.current; startX.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}>
          <div className="flex items-center justify-between px-4 py-3 text-white/80">
            <span className="text-[13px] tabular-nums">{open! + 1} / {photos.length}</span>
            <button type="button" onClick={close} className="rounded-full p-2 hover:bg-white/10" aria-label="Tutup"><X className="h-5 w-5" /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16">
            {/* eslint-disable-next-line @next/next/no-img-element -- tampilan penuh dengan rasio asli */}
            <img src={cur.url} alt={cur.caption ?? `${title}, foto ${open! + 1}`} className="max-h-full max-w-full select-none object-contain" draggable={false} />
            {photos.length > 1 ? <>
              <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 sm:block" aria-label="Foto sebelumnya"><ChevronLeft className="h-6 w-6" /></button>
              <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 sm:block" aria-label="Foto berikutnya"><ChevronRight className="h-6 w-6" /></button>
            </> : null}
          </div>
          <p className="min-h-12 px-5 py-3 text-center text-[13.5px] text-white/75">{cur.caption ?? ""}</p>
        </div>
      ) : null}
    </>
  );
}
