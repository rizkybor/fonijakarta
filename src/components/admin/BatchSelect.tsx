"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, Printer, IdCard, X } from "lucide-react";
import { buttonClass, checkboxClass } from "@/components/admin/ui";

/**
 * Pilih banyak baris lalu unduh FIDI. Bekerja dengan <form method="GET"> yang membungkus tabel:
 * kotak centang bernama "ids" di tiap baris, bar aksi menampilkan jumlah dan tombol ZIP / PDF gabungan.
 */
export function SelectAllBox({ label = "Pilih semua di daftar" }: { label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const toggle = (checked: boolean) => {
    const form = ref.current?.closest("form"); if (!form) return;
    form.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((el) => { el.checked = checked; });
    form.dispatchEvent(new Event("change", { bubbles: true }));
  };
  return <input ref={ref} type="checkbox" className={checkboxClass} aria-label={label} title={label} onChange={(e) => toggle(e.target.checked)} />;
}

export function RowSelectBox({ id, label }: { id: string; label: string }) {
  return <input type="checkbox" name="ids" value={id} className={checkboxClass} aria-label={`Pilih ${label}`} />;
}

export function BatchBar({ action, noun, max = 200 }: { action: string; noun: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const form = ref.current?.closest("form"); if (!form) return;
    const update = () => setCount(form.querySelectorAll('input[name="ids"]:checked').length);
    form.addEventListener("change", update); update();
    const mo = new MutationObserver(update); mo.observe(form, { childList: true, subtree: true });
    return () => { form.removeEventListener("change", update); mo.disconnect(); };
  }, []);
  const clear = () => { const form = ref.current?.closest("form"); form?.querySelectorAll<HTMLInputElement>('input[name="ids"], input[type="checkbox"]').forEach((el) => { el.checked = false; }); form?.dispatchEvent(new Event("change", { bubbles: true })); };
  const over = count > max;
  return (
    <div ref={ref} className={count ? "sticky bottom-3 z-20 mx-3 my-3 flex flex-wrap items-center gap-2 rounded-xl border border-foni-navy/15 bg-white/95 px-3 py-2 shadow-lg shadow-foni-navy/10 backdrop-blur" : "hidden"} role="region" aria-live="polite">
      <IdCard className="h-4 w-4 text-foni-orange" />
      <span className="text-[13px] font-semibold text-foni-navy">{count} {noun} dipilih</span>
      {over ? <span className="text-[12px] text-red-600">Maksimal {max} per unduhan.</span> : null}
      <span className="flex-1" />
      <button type="submit" name="mode" value="zip" formAction={action} formTarget="_blank" disabled={over} className={buttonClass("primary", "sm")} title="PDF per orang, rapi per folder wilayah/klub"><Archive className="h-3.5 w-3.5" /> Unduh ZIP</button>
      <button type="submit" name="mode" value="pdf" formAction={action} formTarget="_blank" disabled={over} className={buttonClass("secondary", "sm")} title="Satu PDF berisi semua kartu, siap cetak"><Printer className="h-3.5 w-3.5" /> Cetak 1 PDF</button>
      <button type="button" onClick={clear} className={buttonClass("ghost", "sm")} aria-label="Batalkan pilihan"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}
