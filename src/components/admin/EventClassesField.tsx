"use client";

import { useState } from "react";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { GENDER_CLASSES } from "@/lib/eventClasses";

const ALL = ATHLETE_CLASSES as readonly string[];
const GENDER = GENDER_CLASSES as readonly string[];
const NUMS = [...new Set(ALL.map((c) => c.slice(1)))];
const PRESETS: { label: string; nums: string[] }[] = [
  { label: "Semua", nums: NUMS },
  { label: "18–21", nums: ["18", "20", "21"] },
  { label: "Junior + 21", nums: ["10", "12", "14", "16", "18", "20", "21"] },
];

const chip = (on: boolean) =>
  `h-7 min-w-10 rounded-md border px-1.5 text-[12px] font-semibold tabular-nums ${on ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"}`;

/**
 * Pilihan "Kelas yang dibuka" di form event. Dikirim sebagai name="classes" (dipisah koma).
 * - Kelompok usia: M10…M60 / W10…W60; semua terpilih (atau tidak ada) = tidak dibatasi.
 * - Men & Women: kelas berdasarkan jenis kelamin saja (tanpa kelompok usia), migrasi 7100.
 */
export default function EventClassesField({ initial, error }: { initial?: string[] | null; error?: string }) {
  const startGender = Boolean(initial?.some((c) => GENDER.includes(c)));
  const [mode, setMode] = useState<"usia" | "gender">(startGender ? "gender" : "usia");
  const [sel, setSel] = useState<Set<string>>(() => new Set(!startGender && initial?.length ? initial : ALL));
  const [gsel, setGsel] = useState<Set<string>>(() => new Set(startGender ? initial!.filter((c) => GENDER.includes(c)) : GENDER));
  const toggle = (set: typeof setSel, c: string) => set((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const setNums = (nums: string[]) => setSel(new Set(ALL.filter((c) => nums.includes(c.slice(1)))));
  const all = sel.size === 0 || sel.size === ALL.length;
  const value = mode === "gender"
    ? GENDER.filter((c) => gsel.has(c)).join(",") || GENDER.join(",")
    : all ? "" : ALL.filter((c) => sel.has(c)).join(",");

  return (
    <div className="space-y-2">
      <input type="hidden" name="classes" value={value} />
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Jenis kelas">
        {([["usia", "Kelompok usia"], ["gender", "Men & Women"]] as const).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
            className={`h-8 rounded-md border text-[12.5px] font-semibold ${mode === v ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{l}</button>
        ))}
      </div>

      {mode === "gender" ? (
        <>
          <div className="flex flex-wrap gap-1">
            {GENDER.map((c) => (
              <button key={c} type="button" aria-pressed={gsel.has(c)} onClick={() => toggle(setGsel, c)} className={`${chip(gsel.has(c))} px-3`}>{c}</button>
            ))}
          </div>
          <p className={`text-[12px] ${error ? "text-red-600" : "text-slate-400"}`}>
            {error ?? "Tanpa kelompok usia: semua putra di kelas Men, semua putri di kelas Women."}
            {!error && gsel.size === 1 ? ` Hanya ${[...gsel][0]} yang dibuka.` : ""}
          </p>
        </>
      ) : (
        <>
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
                  return <button key={c} type="button" aria-pressed={on} onClick={() => toggle(setSel, c)} className={chip(on)}>{c}</button>;
                })}
              </div>
            </div>
          ))}
          <p className={`text-[12px] ${error ? "text-red-600" : "text-slate-400"}`}>
            {error ?? (all
              ? "Semua kelas dibuka."
              : `${sel.size} kelas dibuka. Kelas peserta sesuai usianya (boleh naik); bila kelas usianya tidak dibuka, dinaikkan ke kelas dibuka terdekat (mis. M14 → M18).`)}
          </p>
        </>
      )}
    </div>
  );
}
