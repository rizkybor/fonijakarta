"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Baris tabel yang bisa diklik untuk membuka `href`.
 * Klik pada tombol/tautan/form di dalam baris tidak ikut memicu navigasi.
 */
export default function RowLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();

  const isInteractive = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest("a, button, input, select, textarea, label, form, [data-no-row-link]"));

  const onClick = (e: MouseEvent<HTMLTableRowElement>) => {
    if (isInteractive(e.target)) return;
    if (window.getSelection()?.toString()) return; // sedang menyeleksi teks
    if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
    else router.push(href);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); router.push(href); }
  };

  return (
    <tr
      data-href={href}
      tabIndex={0}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onMouseEnter={() => router.prefetch(href)}
      className={cn(className, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foni-navy/30")}
    >
      {children}
    </tr>
  );
}
