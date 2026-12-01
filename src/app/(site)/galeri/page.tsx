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
      <section className="border-b border-slate-100 bg-white pb-8 pt-28 md:pb-14 md:pt-32">
        <div className="mx-auto max-w-7xl px-5 md:px-6">
          <p className="text-[13px] font-semibold text-foni-orange">Galeri FONI DKI Jakarta</p>
          <h1 className="mt-3 max-w-3xl text-[30px] font-black leading-[1.1] tracking-tight text-slate-900 sm:text-5xl">Dari garis start sampai podium.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-500 md:text-lg">
            Dokumentasi kegiatan orienteering di DKI Jakarta: kejuaraan, latihan, workshop, mini event, dan prestasi atlet. Pilih kegiatan untuk melihat semua fotonya.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pt-6 md:px-6 md:pt-10">
        <GaleriBrowser items={items} />
      </section>
    </div>
  );
}
