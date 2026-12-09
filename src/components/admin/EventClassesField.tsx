"use client";

import { useState } from "react";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";

const ALL = ATHLETE_CLASSES as readonly string[];
const NUMS = [...new Set(ALL.map((c) => c.slice(1)))];
const PRESETS: { label: string; nums: string[] }[] = [
  { label: "Semua", nums: NUMS },
  { label: "18–21", nums: ["18", "20", "21"] },
  { label: "Junior + 21", nums: ["10", "12", "14", "16", "18", "20", "21"] },
];

/**
 * Pilihan "Kelas yang dibuka" di form event. Dikirim sebagai name="classes" (dipisah koma);
 * semua kelas terpilih (atau tidak ada) = tidak dibatasi.
 */
export default function EventClassesField({ initial, error }: { initial?: string[] | null; error?: string }) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(initial?.length ? initial : ALL));
  const toggle = (c: string) => setSel((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const setNums = (nums: string[]) => setSel(new Set(ALL.filter((c) => nums.includes(c.slice(1)))));
  const all = sel.size === 0 || sel.size === ALL.length;
  const value = all ? "" : ALL.filter((c) => sel.has(c)).join(",");

  return (
    <div className="space-y-2">
      <input type="hidden" name="classes" value={value} />
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" onClick={() => setNums(p.nums)}
            className="h-7 rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-600 hover:border-slate-300 hover:text-foni-navy">{p.label}</button>
        ))}
      </div>
      {(["M", "W"] as const).map((sex) => (
        <div key={sex}>
          <div className="mb-1 text-[11.5px] font-medium text-slate-500">{sex === "M" ? "Putra (M)" : "Putri (W)"}</div>
          <div className="flex flex-wrap gap-1">
            {NUMS.map((n) => {
              const c = `${sex}${n}`, on = sel.has(c);
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)}
                  className={`h-7 min-w-10 rounded-md border px-1.5 text-[12px] font-semibold tabular-nums ${on ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"}`}>{c}</button>
              );
            })}
          </div>
        </div>
      ))}
      <p className={`text-[12px] ${error ? "text-red-600" : "text-slate-400"}`}>
        {error ?? (all
          ? "Semua kelas dibuka."
          : `${sel.size} kelas dibuka. Atlet junior di bawah kelas terendah otomatis naik ke kelas dibuka terdekat (mis. M14 → M18); master turun ke kelas master dibuka terdekat atau 21.`)}
      </p>
    </div>
  );
}
