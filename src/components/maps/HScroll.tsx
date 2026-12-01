"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";

/**
 * Baris geser horizontal dengan tanda yang terlihat: tepi memudar, tombol panah,
 * bilah progres, dan petunjuk "geser" di ponsel. Tanda hanya muncul bila isinya melebihi lebar layar.
 */
export default function HScroll({ children, label, header }: { children: ReactNode; label: string; header?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [s, setS] = useState({ left: false, right: false, progress: 0, ratio: 1 });
  const [touched, setTouched] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current; if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setS({ left: el.scrollLeft > 4, right: el.scrollLeft < max - 4, progress: max > 0 ? el.scrollLeft / max : 0, ratio: el.scrollWidth ? el.clientWidth / el.scrollWidth : 1 });
  }, []);

  useEffect(() => {
    const el = ref.current; if (!el) return;
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [measure, children]);

  const step = (dir: 1 | -1) => {
    const el = ref.current; if (!el) return;
    const card = el.querySelector<HTMLElement>(":scope > *");
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? el.clientWidth * 0.8) + 24), behavior: "smooth" });
  };
  const overflow = s.ratio < 0.999;

  return (
    <div>
      <div className="mb-4 flex items-center gap-3 md:mb-8 md:gap-4">
        {header}
        {overflow ? (
          <div className="hidden shrink-0 items-center gap-1.5 md:flex">
            <button type="button" onClick={() => step(-1)} disabled={!s.left} aria-label={`Geser ${label} ke kiri`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-foni-navy hover:text-foni-navy disabled:opacity-35 disabled:hover:border-slate-200 disabled:hover:text-slate-700">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => step(1)} disabled={!s.right} aria-label={`Geser ${label} ke kanan`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-foni-navy hover:text-foni-navy disabled:opacity-35 disabled:hover:border-slate-200 disabled:hover:text-slate-700">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="relative">
        <div
          ref={ref}
          onScroll={() => { measure(); if (!touched) setTouched(true); }}
          role="region"
          aria-label={`Daftar peta ${label}`}
          tabIndex={0}
          className="hide-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 outline-none md:mx-0 md:gap-6 md:px-0 md:pb-5"
        >
          {children}
        </div>
        {/* Tepi memudar: tanda masih ada kartu di sisi itu */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 -left-5 w-10 bg-gradient-to-r from-slate-50 to-transparent transition-opacity duration-300 md:left-0 md:w-16 ${s.left ? "opacity-100" : "opacity-0"}`} />
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 -right-5 w-14 bg-gradient-to-l from-slate-50 via-slate-50/70 to-transparent transition-opacity duration-300 md:right-0 md:w-24 ${s.right ? "opacity-100" : "opacity-0"}`} />
        {/* Tombol kanan mengambang di ponsel */}
        {s.right ? (
          <button type="button" onClick={() => step(1)} aria-label={`Geser ${label} ke kanan`}
            className="absolute right-0 top-[88px] flex h-9 w-9 items-center justify-center rounded-full bg-white text-foni-navy shadow-md ring-1 ring-slate-200 md:hidden">
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {overflow ? (
        <div className="flex items-center gap-3">
          <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div className="absolute inset-y-0 rounded-full bg-foni-navy transition-[left] duration-150"
              style={{ width: `${Math.max(12, s.ratio * 100)}%`, left: `${s.progress * (100 - Math.max(12, s.ratio * 100))}%` }} />
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-slate-400 transition-opacity md:hidden ${touched ? "opacity-0" : "opacity-100"}`}>
            <MoveHorizontal className="h-3.5 w-3.5" /> Geser untuk melihat peta lain
          </span>
        </div>
      ) : null}
    </div>
  );
}
