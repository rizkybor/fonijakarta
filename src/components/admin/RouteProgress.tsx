"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Garis progres oranye tipis di atas layar saat berpindah halaman.
 * Mengubah DOM langsung (tanpa state) agar tidak memicu render ulang.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const bar = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const width = useRef(0);
  const key = `${pathname}?${search.toString()}`;
  const lastKey = useRef(key);

  const set = (w: number, visible: boolean) => {
    width.current = w;
    if (bar.current) {
      bar.current.style.width = `${w}%`;
      bar.current.style.opacity = visible ? "1" : "0";
    }
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const a = target?.closest("a[href]") as HTMLAnchorElement | null;
      // Klik tombol/isian di dalam baris (Hapus, Ubah status, checkbox, dialog) bukan navigasi: jangan mulai progres
      const interactive = !a && Boolean(target?.closest("button, input, select, textarea, label, form, summary, [role=dialog], [data-no-row-link]"));
      const row = interactive ? null : target?.closest("tr[data-href]");
      if (a?.hasAttribute("download")) return;
      const href = a?.getAttribute("href") ?? row?.getAttribute("data-href");
      if (!href || !href.startsWith("/") || a?.target === "_blank") return;
      if (href === window.location.pathname + window.location.search) return;
      set(12, true);
      if (timer.current) clearInterval(timer.current);
      const started = Date.now();
      timer.current = setInterval(() => {
        const w = width.current;
        if (w < 85) set(w + (85 - w) * 0.12, true);
        // Pengaman: bila tidak ada perpindahan halaman dalam 10 detik, sembunyikan agar tidak menggantung
        if (Date.now() - started > 10_000) { if (timer.current) clearInterval(timer.current); set(0, false); }
      }, 200);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    if (timer.current) clearInterval(timer.current);
    set(100, true);
    const t = setTimeout(() => set(0, false), 350);
    return () => clearTimeout(t);
  }, [key]);

  return <div ref={bar} className="route-progress" style={{ width: 0, opacity: 0 }} aria-hidden="true" />;
}
