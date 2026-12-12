"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export type ExportMenuItem = { href: string; label: string; hint?: string; icon?: ReactNode; /** Tampil abu-abu & tidak bisa diklik. */ disabled?: boolean };

/** Tombol dengan menu unduhan (mis. Ekspor → Excel lengkap / Start list .xlsx / .csv). */
export default function ExportMenu({ label, icon, items, className }: { label: string; icon?: ReactNode; items: ExportMenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${className ?? ""} w-full`}>
        {icon} {label} <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((it) => {
            const body = (
              <>
                <span className={`mt-0.5 shrink-0 ${it.disabled ? "grayscale opacity-60" : ""}`}>{it.icon}</span>
                <span><span className={`block font-medium ${it.disabled ? "text-slate-400" : "text-slate-800"}`}>{it.label}</span>{it.hint ? <span className="block text-[11.5px] text-slate-400">{it.hint}</span> : null}</span>
              </>
            );
            return it.disabled ? (
              <div key={it.href} role="menuitem" aria-disabled="true" className="flex cursor-not-allowed items-start gap-2.5 px-3 py-2 text-[13px] text-slate-400">{body}</div>
            ) : (
              <a key={it.href} role="menuitem" href={it.href} onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50">{body}</a>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
