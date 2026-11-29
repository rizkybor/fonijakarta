"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { inputClass, selectClass } from "@/components/admin/ui";

export type FilterField =
  | { name: string; label: string; type: "search"; placeholder?: string }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[] };

/** Baris filter yang menulis ke query string (q, status, dst). Halaman server membaca searchParams. */
export default function FilterBar({ fields }: { fields: FilterField[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searchField = fields.find((f) => f.type === "search");
  const [q, setQ] = useState(searchField ? params.get(searchField.name) ?? "" : "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value); else next.delete(name);
    next.delete("saved");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  useEffect(() => {
    if (!searchField) return;
    const current = params.get(searchField.name) ?? "";
    if (q === current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => set(searchField.name, q.trim()), 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = useMemo(() => fields.some((f) => params.get(f.name)), [fields, params]);

  return (
    <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 px-5 py-3.5">
      {fields.map((f) =>
        f.type === "search" ? (
          <label key={f.name} className="relative min-w-0 flex-1 basis-56">
            <span className="sr-only">{f.label}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={f.placeholder ?? f.label} className={`${inputClass} pl-9`} />
          </label>
        ) : (
          <label key={f.name} className="min-w-0 basis-40">
            <span className="sr-only">{f.label}</span>
            <select value={params.get(f.name) ?? ""} onChange={(e) => set(f.name, e.target.value)} className={selectClass} aria-label={f.label}>
              <option value="">{f.label}: semua</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ),
      )}
      {active ? (
        <button type="button" onClick={() => { setQ(""); router.replace(pathname, { scroll: false }); }} className="inline-flex h-10 items-center gap-1 rounded-md px-2.5 text-[13px] text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-3.5 w-3.5" /> Reset
        </button>
      ) : null}
    </div>
  );
}
