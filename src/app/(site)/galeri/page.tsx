import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { sectionMetadata } from "@/lib/pageMeta";
import { coverOf, photosOf, type GaleriAlbum } from "@/lib/galeri";
import { fmtDate } from "@/lib/datetime";
import GaleriBrowser, { type GaleriCard } from "@/components/galeri/GaleriBrowser";

export const metadata: Metadata = sectionMetadata("galeri");
export const revalidate = 60;

export default async function GaleriPage() {
  const { data } = await supabase
    .from("galeri_kegiatan")
    .select("slug, title, kind, is_prestasi, achievement, event_date, location, cover, photos")
    .eq("is_published", true)
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(300);
  const items: GaleriCard[] = ((data ?? []) as GaleriAlbum[]).map((a) => ({
    slug: a.slug, title: a.title, kind: a.kind, is_prestasi: a.is_prestasi, achievement: a.achievement,
    date: a.event_date ? fmtDate(a.event_date, "long") : null, location: a.location, cover: coverOf(a), count: photosOf(a.photos).length,
  }));

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-32">
      {/* Hero: sama dengan Galeri Peta (/maps) */}
      <section className="relative border-b border-slate-100 bg-white pb-10 pt-28 md:pb-24 md:pt-32">
        <div className="relative z-10 mx-auto max-w-7xl px-5 text-center md:px-6">
          <div className="mb-3 inline-flex items-center justify-center gap-3 md:mb-6 md:gap-4">
            <div className="h-0.5 w-6 bg-foni-navy md:w-8"></div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 md:text-sm">Dokumentasi Kegiatan</span>
            <div className="h-0.5 w-6 bg-foni-navy md:w-8"></div>
          </div>
          <h1 className="mx-auto mb-3 max-w-4xl text-[32px] font-black leading-[1.1] tracking-tight text-slate-900 sm:text-5xl md:mb-8 md:text-7xl md:tracking-tighter">
            Galeri Kegiatan <br />
            <span className="text-foni-navy">DKI Jakarta</span>
          </h1>
          <p className="mx-auto max-w-2xl text-sm font-light leading-relaxed text-slate-500 md:text-xl">
            Dokumentasi kejuaraan, latihan, workshop, mini event, dan prestasi orienteering FONI DKI Jakarta.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pt-6 md:px-6 md:pt-10">
        <GaleriBrowser items={items} />
      </section>
    </div>
  );
}
