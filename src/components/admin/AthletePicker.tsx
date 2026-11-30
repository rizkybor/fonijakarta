"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, UserPlus } from "lucide-react";
import Avatar from "@/components/Avatar";
import { inputClass, selectClass, Notice } from "@/components/admin/ui";
import { addAthlete, searchAthletes, type AthleteHit } from "@/app/(admin)/admin/(dashboard)/delegasi/actions";
import type { CategoryRow } from "@/lib/validations/delegasi";

/** Cari atlet dari seluruh klub terdaftar DKI Jakarta, lalu masukkan ke kategori. */
export default function AthletePicker({ delegationId, categories, taken }: { delegationId: string; categories: CategoryRow[]; taken: Set<string> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [catState, setCat] = useState("");
  // Kategori efektif: pilihan pengguna bila masih ada, jika tidak kategori pertama (kategori bisa ditambah setelah komponen tampil).
  const cat = categories.some((c) => c.id === catState) ? catState : (categories[0]?.id ?? "");
  const [hits, setHits] = useState<AthleteHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      searchAthletes(q).then(setHits).catch(() => setHits([])).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  if (categories.length === 0) return <Notice tone="warning">Tambahkan kategori lomba dulu sebelum mendaftarkan atlet.</Notice>;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atlet dari semua klub…" className={`${inputClass} pl-9`} />
        </label>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${selectClass} sm:w-64`} aria-label="Kategori tujuan">
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.class}</option>)}
        </select>
      </div>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
        {loading && hits.length === 0 ? <li className="px-3 py-3 text-[13px] text-slate-400">Mencari…</li> : null}
        {!loading && hits.length === 0 ? <li className="px-3 py-3 text-[13px] text-slate-400">Tidak ada atlet yang cocok.</li> : null}
        {hits.map((a) => {
          const key = `${cat}:${a.id}`, already = taken.has(key);
          return (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2">
              <Avatar src={a.photo} alt="" size={28} className="rounded-md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium text-slate-900">{a.name} <span className="font-normal text-slate-400">· {a.gender} · {a.class}</span></span>
                <span className="block truncate text-[12px] text-slate-500">{a.klub?.name} · <span className="font-medium text-foni-navy">Pengcab {a.klub?.region}</span></span>
              </span>
              <button
                type="button"
                disabled={pending || already || !cat}
                onClick={() => { if (!cat) return setError("Pilih kategori dulu."); setError(null); start(async () => { const r = await addAthlete(delegationId, cat, a.id); if (r.error) setError(r.error); else setTimeout(() => router.refresh(), 0); }); }}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-3 text-[12.5px] font-semibold text-foni-navy hover:bg-foni-navy/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} {already ? "Sudah masuk" : "Masukkan"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
