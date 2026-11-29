"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

/** Slide gambar beranda: berganti otomatis tiap 6 detik, jeda saat kursor di atas, titik navigasi, dan panah. */
export default function HeroSlides({ images, interval = 6000 }: { images: string[]; interval?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const n = images.length;
  useEffect(() => {
    if (n < 2 || paused || hover) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), interval);
    return () => clearInterval(t);
  }, [n, paused, hover, interval]);
  const go = (d: number) => setI((x) => (x + d + n) % n);

  return (
    <div
      className="relative w-full aspect-4/3 md:aspect-21/9 rounded-3xl md:rounded-[3rem] overflow-hidden bg-slate-900 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.25)] border-4 md:border-[6px] lg:border-8 border-white/80 ring-1 ring-slate-200 group"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} role="region" aria-roledescription="carousel" aria-label="Galeri beranda"
    >
      {images.map((src, k) => (
        <div key={src} className={`absolute inset-0 transition-opacity duration-1000 ease-out ${k === i ? "opacity-100" : "opacity-0"}`} aria-hidden={k !== i}>
          <Image src={src} alt="" fill unoptimized priority={k === 0} sizes="100vw" className={`object-cover transition-transform duration-[7000ms] ease-linear ${k === i ? "scale-105" : "scale-100"}`} />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 via-transparent to-transparent pointer-events-none" />
      <div className="absolute inset-0 shadow-[inset_0_0_30px_rgba(0,0,0,0.2)] pointer-events-none rounded-[2.2rem] md:rounded-[2.6rem]" />

      {n > 1 ? (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Sebelumnya" className="absolute left-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-slate-900 opacity-0 shadow-lg backdrop-blur transition-all hover:bg-white group-hover:opacity-100 md:flex"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => go(1)} aria-label="Berikutnya" className="absolute right-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-slate-900 opacity-0 shadow-lg backdrop-blur transition-all hover:bg-white group-hover:opacity-100 md:flex"><ChevronRight className="h-5 w-5" /></button>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-4 sm:p-6">
            <div className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-2 backdrop-blur-md border border-white/10">
              {images.map((_, k) => (
                <button key={k} type="button" onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} aria-current={k === i} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-foni-orange" : "w-1.5 bg-white/60 hover:bg-white"}`} />
              ))}
            </div>
            <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused} className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-2.5 text-xs font-bold text-white shadow-lg backdrop-blur-md border border-white/10 hover:bg-slate-900 sm:text-sm">
              {paused ? <><Play className="h-4 w-4" /> Lanjutkan</> : <><Pause className="h-4 w-4" /> Jeda</>}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
