"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trophy } from "lucide-react";
import { GALERI_KINDS, kindLabel } from "@/lib/galeri";

export type GaleriCard = { slug: string; title: string; kind: string; is_prestasi: boolean; achievement: string | null; date: string | null; location: string | null; cover: string | null; count: number };

/** Daftar kegiatan dengan filter Prestasi dan jenis kegiatan. */
export default function GaleriBrowser({ items }: { items: GaleriCard[] }) {
  const [tab, setTab] = useState<string>("");
  const tabs = [
    { value: "", label: "Semua", n: items.length },
    { value: "prestasi", label: "Prestasi", n: items.filter((i) => i.is_prestasi).length },
    ...GALERI_KINDS.map((k) => ({ value: k.value, label: k.label, n: items.filter((i) => i.kind === k.value).length })),
  ].filter((t) => t.value === "" || t.n > 0);
  const shown = items.filter((i) => !tab || (tab === "prestasi" ? i.is_prestasi : i.kind === tab));

  return (
    <div>
      <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:mb-10 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Saring kegiatan">
        {tabs.map((t) => (
          <button key={t.value || "all"} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${tab === t.value ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
            {t.value === "prestasi" ? <Trophy className={`h-3.5 w-3.5 ${tab === t.value ? "text-foni-orange" : "text-amber-600"}`} /> : null}
            {t.label}<span className={tab === t.value ? "text-white/60" : "text-slate-400"}>{t.n}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">Belum ada dokumentasi kegiatan{tab ? " untuk pilihan ini" : ""}.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((a) => (
            <li key={a.slug}>
              <Link href={`/galeri/${a.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-200">
                  {a.cover ? <Image src={a.cover} alt="" fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : null}
                  <span className="absolute bottom-3 right-3 rounded-md bg-black/60 px-2 py-0.5 text-[11.5px] font-semibold text-white">{a.count} foto</span>
                  {a.is_prestasi ? <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-md bg-foni-orange px-2 py-0.5 text-[11.5px] font-bold text-foni-navy"><Trophy className="h-3 w-3" /> Prestasi</span> : null}
                </div>
                <div className="mt-3">
                  <p className="text-[12.5px] font-semibold text-slate-500">
                    <span className="text-foni-navy">{kindLabel(a.kind)}</span>
                    {a.date ? <> · {a.date}</> : null}
                  </p>
                  <h3 className="mt-1 text-[17px] font-bold leading-snug text-slate-900 group-hover:text-foni-navy">{a.title}</h3>
                  {a.is_prestasi && a.achievement ? <p className="mt-1 text-[13.5px] font-semibold text-amber-700">{a.achievement}</p> : a.location ? <p className="mt-1 text-[13.5px] text-slate-500">{a.location}</p> : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
