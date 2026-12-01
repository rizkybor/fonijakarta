import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SITE_URL } from "@/lib/site";
import { coverOf, kindLabel, photosOf, type GaleriAlbum } from "@/lib/galeri";
import { fmtDate } from "@/lib/datetime";
import PhotoGrid from "@/components/galeri/PhotoGrid";
import ShareLink from "@/components/keanggotaan/ShareLink";
import { ogImageUrl } from "@/lib/ogImage";

export const revalidate = 60;

async function getAlbum(slug: string) {
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) return null;
  const { data } = await supabase.from("galeri_kegiatan").select("*").eq("slug", slug).eq("is_published", true).maybeSingle();
  return data as GaleriAlbum | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = await getAlbum(slug);
  if (!a) return { title: "Kegiatan Tidak Ditemukan", robots: { index: false } };
  const n = photosOf(a.photos).length;
  const title = `${a.title} · Galeri ${kindLabel(a.kind)}`;
  const description = (a.description?.slice(0, 150) ?? `${n} foto ${kindLabel(a.kind).toLowerCase()}${a.location ? ` di ${a.location}` : ""}${a.event_date ? `, ${fmtDate(a.event_date, "long")}` : ""}.`) + (a.is_prestasi && a.achievement ? ` Prestasi: ${a.achievement}.` : "") + " Galeri FONI DKI Jakarta.";
  const url = `${SITE_URL}/galeri/${a.slug}`;
  const cover = ogImageUrl(coverOf(a));
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, locale: "id_ID", siteName: "FONI Pengprov DKI Jakarta", title: `${title} | FONI DKI Jakarta`, description, ...(cover ? { images: [{ url: cover, width: 1200, height: 630, alt: a.title }] } : {}) },
    twitter: { card: "summary_large_image", title: `${title} | FONI DKI Jakarta`, description, ...(cover ? { images: [cover] } : {}) },
  };
}

export default async function GaleriDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await getAlbum(slug);
  if (!a) notFound();
  const photos = photosOf(a.photos);
  const { data: others } = await supabase.from("galeri_kegiatan").select("slug, title, kind, event_date, cover, photos").eq("is_published", true).neq("id", a.id)
    .order("event_date", { ascending: false, nullsFirst: false }).limit(3);

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-28">
      <section className="mx-auto max-w-7xl px-5 pt-28 md:px-6 md:pt-32">
        <Link href="/galeri" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-4 w-4" /> Galeri</Link>
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-8">
            <p className="text-[13px] font-semibold text-slate-500">
              <span className="text-foni-navy">{kindLabel(a.kind)}</span>
              {a.event_date ? <> · {fmtDate(a.event_date, "long")}</> : null}
              {a.location ? <> · {a.location}</> : null}
            </p>
            <h1 className="mt-2 text-[28px] font-black leading-[1.12] tracking-tight text-slate-900 sm:text-[44px]">{a.title}</h1>
            {a.description ? <p className="mt-4 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-slate-600">{a.description}</p> : null}
          </div>
          <div className="space-y-4 lg:col-span-4 lg:pt-7">
            {a.is_prestasi && a.achievement ? (
              <div className="border-l-4 border-foni-orange bg-amber-50/60 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-amber-700"><Trophy className="h-3.5 w-3.5" /> Prestasi</p>
                <p className="mt-1 text-[17px] font-bold text-slate-900">{a.achievement}</p>
              </div>
            ) : null}
            <p className="text-[13px] text-slate-500">{photos.length} foto</p>
            <ShareLink url={`${SITE_URL}/galeri/${a.slug}`} title={a.title} text={`${a.title} · Galeri FONI DKI Jakarta`} />
          </div>
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-7xl px-2 sm:px-5 md:mt-12 md:px-6">
        {photos.length ? <PhotoGrid photos={photos} title={a.title} /> : <p className="rounded-xl border border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-500">Foto kegiatan ini belum diunggah.</p>}
      </section>

      {others?.length ? (
        <section className="mx-auto mt-16 max-w-7xl border-t border-slate-100 px-5 pt-10 md:px-6">
          <h2 className="text-lg font-bold text-slate-900">Kegiatan lainnya</h2>
          <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {(others as GaleriAlbum[]).map((o) => {
              const c = coverOf(o);
              return (
                <li key={o.slug}>
                  <Link href={`/galeri/${o.slug}`} className="group block">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-200">{c ? <Image src={c} alt="" fill unoptimized sizes="33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : null}</div>
                    <p className="mt-2 text-[12.5px] font-semibold text-foni-navy">{kindLabel(o.kind)}{o.event_date ? <span className="text-slate-500"> · {fmtDate(o.event_date, "long")}</span> : null}</p>
                    <p className="text-[15px] font-bold text-slate-900 group-hover:text-foni-navy">{o.title}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
