import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Calendar,
  ChevronRight,
  ArrowUpRight,
  TrendingUp,
  Sparkles,
  Tag,
} from "lucide-react";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { sectionMetadata } from "@/lib/pageMeta";

// Define the Berita type
type Berita = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  image: string;
  featured: boolean;
  published_at: string;
};

export const metadata: Metadata = sectionMetadata("berita");

export const revalidate = 60; // Revalidate every 60 seconds

export default async function BeritaPage() {
  // Fetch news from Supabase
  const [{ data: newsArticles, error }, { data: sponsorsData }] = await Promise.all([
    supabase
      .from("berita")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false }),
    supabase
      .from("partners")
      .select("id, name, logo, link, tier")
      .eq("kind", "sponsor")
      .eq("is_active", true)
      .order("sort_order"),
  ]);
  const sponsors = (sponsorsData ?? []) as { id: string; name: string; logo: string | null; link: string | null; tier: string | null }[];

  if (error) {
    console.error("Failed to fetch news:", error);
    notFound();
  }

  const articles = (newsArticles || []) as Berita[];
  const featuredNews = articles.filter((news) => news.featured);
  const regularNews = articles.filter((news) => !news.featured);

  // Format date helper
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16 md:pb-24">
      {/* 1. Header Section */}
      <section className="pt-28 pb-8 md:pt-32 md:pb-16 px-5 md:px-6 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-white border border-slate-200 text-xs md:text-sm font-bold text-slate-600 mb-4 md:mb-6 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 md:w-4 md:h-4 text-foni-orange" />
          Kabar Terbaru
        </div>
        <h1 className="text-[32px] leading-tight md:text-6xl font-black text-slate-900 tracking-tight md:tracking-tighter mb-3 md:mb-6">
          Pusat{" "}
          <span className="text-transparent bg-clip-text bg-linear-to-r from-foni-navy to-blue-600">
            Berita
          </span>
        </h1>
        <p className="mx-auto max-w-md md:max-w-none text-sm md:text-xl text-slate-500 font-light leading-relaxed">
          Informasi terkini seputar kegiatan, prestasi, dan perkembangan
          olahraga orienteering di DKI Jakarta.
        </p>
      </section>

      {/* 2. Featured News Carousel */}
      <section className="max-w-7xl mx-auto px-5 md:px-6 mb-8 md:mb-16">
        <div className="flex items-center gap-3 mb-4 md:mb-6">
          <div className="w-6 md:w-8 h-0.5 bg-foni-orange"></div>
          <span className="text-xs md:text-sm font-bold text-slate-400 uppercase tracking-widest">
            Sorotan Utama
          </span>
        </div>

        <div className="flex overflow-x-auto gap-4 md:gap-6 pb-4 md:pb-8 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {featuredNews.map((news) => (
            <Link
              href={`/berita/${news.slug}`}
              key={news.id}
              className={`${featuredNews.length > 1 ? "min-w-[85vw]" : "min-w-full"} md:min-w-150 lg:min-w-200 bg-white rounded-3xl md:rounded-[2.5rem] border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col md:flex-row group snap-center`}
            >
              <div className="relative w-full md:w-1/2 aspect-video md:aspect-auto md:h-100 overflow-hidden bg-slate-100">
                <Image
                  src={news.image}
                  alt={news.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute top-3 left-3 md:top-6 md:left-6 bg-white/95 backdrop-blur-sm px-3 py-1 md:px-4 md:py-2 rounded-full text-[11px] md:text-xs font-bold text-foni-navy shadow-sm">
                  {news.category}
                </div>
              </div>
              <div className="w-full md:w-1/2 p-4 md:p-10 lg:p-12 flex flex-col justify-center">
                <div className="flex items-center gap-2 md:gap-3 text-slate-400 text-xs md:text-sm font-bold mb-2 md:mb-4">
                  <Calendar className="w-3.5 h-3.5 md:w-4 md:h-4 text-foni-orange" />
                  {formatDate(news.published_at)}
                </div>
                <h2 className="text-lg md:text-3xl font-black text-slate-900 mb-2 md:mb-4 leading-snug md:leading-tight group-hover:text-foni-navy transition-colors line-clamp-3">
                  {news.title}
                </h2>
                <p className="text-sm md:text-base text-slate-500 leading-relaxed mb-4 md:mb-8 line-clamp-2 md:line-clamp-3">
                  {news.excerpt}
                </p>
                <div className="mt-auto flex items-center gap-2 text-foni-navy font-bold text-[13px] md:text-sm">
                  Baca Selengkapnya{" "}
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Main Content & Sidebar Grid */}
      <section className="max-w-7xl mx-auto px-5 md:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 md:gap-12">
          {/* Left Column: News List */}
          <div className="lg:col-span-8">
            <div className="flex items-center justify-between mb-4 md:mb-8">
              <div className="flex items-center gap-3">
                <div className="w-6 md:w-8 h-0.5 bg-blue-600"></div>
                <span className="text-xs md:text-sm font-bold text-slate-400 uppercase tracking-widest">
                  Berita Lainnya
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 md:gap-6">
              {regularNews.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-6 text-center text-sm text-slate-500">Belum ada berita lainnya.</p>
              ) : null}
              {regularNews.map((news) => (
                <Link
                  href={`/berita/${news.slug}`}
                  key={news.id}
                  className="bg-white rounded-2xl md:rounded-4xl border border-slate-200 p-3 md:p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-row gap-3 md:gap-6 group items-center"
                >
                  <div className="relative w-24 sm:w-48 aspect-square sm:aspect-video rounded-xl md:rounded-2xl overflow-hidden bg-slate-100 shrink-0">
                    <Image
                      src={news.image}
                      alt={news.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-1.5 md:mb-3">
                      <span className="px-2 py-0.5 md:px-3 md:py-1 rounded-md md:rounded-lg bg-slate-50 border border-slate-100 text-[10px] font-bold text-foni-navy uppercase tracking-wider">
                        {news.category}
                      </span>
                      <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" />{" "}
                        {formatDate(news.published_at)}
                      </span>
                    </div>
                    <h3 className="text-[15px] md:text-xl font-bold text-slate-900 md:mb-3 leading-snug md:leading-tight group-hover:text-blue-600 transition-colors line-clamp-2">
                      {news.title}
                    </h3>
                    <p className="hidden sm:block text-sm text-slate-500 line-clamp-2 leading-relaxed">
                      {news.excerpt}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

          </div>

          {/* Right Column: Sidebar / Sponsorship Space */}
          <div className="lg:col-span-4 space-y-4 md:space-y-8">
            {/* Sponsor Banner Box */}
            <div className="bg-white rounded-3xl md:rounded-4xl border border-slate-200 p-5 md:p-8 shadow-sm text-center relative overflow-hidden group cursor-pointer hover:shadow-lg transition-shadow">
              <div className="absolute top-0 right-0 w-32 h-32 bg-orange-100 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>

              <div className="w-11 h-11 md:w-16 md:h-16 mx-auto bg-foni-orange/10 rounded-xl md:rounded-2xl flex items-center justify-center mb-3 md:mb-6 text-foni-orange">
                <TrendingUp className="w-5 h-5 md:w-8 md:h-8" />
              </div>
              <h3 className="text-lg md:text-xl font-black text-slate-900 mb-1 md:mb-2">
                Space Promosi
              </h3>
              <p className="text-[13px] md:text-sm text-slate-500 mb-4 md:mb-6">
                Jangkau ribuan audiens aktif dan dukung perkembangan olahraga
                orienteering di DKI Jakarta.
              </p>
              <a
                href="https://wa.me/6285692660605"
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer inline-flex items-center gap-2 text-[13px] md:text-sm font-bold text-white bg-foni-navy px-5 py-2.5 md:px-6 md:py-3 rounded-full hover:bg-slate-800 transition-colors"
              >
                Hubungi Bidang Kemitraan Kami <ChevronRight className="w-4 h-4" />
              </a>
            </div>

            {/* Categories / Tags Widget */}
            <div className="bg-white rounded-3xl md:rounded-4xl border border-slate-200 p-5 md:p-8 shadow-sm">
              <div className="flex items-center gap-2 mb-3 md:mb-6">
                <Tag className="w-5 h-5 text-slate-400" />
                <h3 className="text-lg font-bold text-slate-900">Kategori</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "Event",
                  "Prestasi",
                  "Pelatihan",
                  "Sosialisasi",
                  "Pemetaan",
                ].map((cat) => (
                  <Link
                    key={cat}
                    href="#"
                    className="px-3 py-1.5 md:px-4 md:py-2 rounded-lg md:rounded-xl bg-slate-50 border border-slate-100 text-[13px] md:text-sm font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition-colors"
                  >
                    {cat}
                  </Link>
                ))}
              </div>
            </div>

            {/* Official Sponsor Grid */}
            <div className="bg-white rounded-3xl md:rounded-4xl border border-slate-200 p-5 md:p-8 shadow-sm">
              <h3 className="text-base md:text-lg font-bold text-slate-900 mb-3 md:mb-6 text-center">
                Mitra & Sponsor
              </h3>
              <div className="grid grid-cols-2 gap-2.5 md:gap-4">
                {sponsors.map((sp) => (
                  <Link
                    key={sp.id}
                    href={sp.link ?? "#"}
                    className="aspect-[2/1] lg:aspect-square bg-slate-50 rounded-xl md:rounded-2xl border border-slate-100 flex items-center justify-center p-3 md:p-4 hover:border-slate-300 hover:bg-white hover:shadow-sm transition-all grayscale hover:grayscale-0"
                    title={sp.name}
                  >
                    <div className="text-xs font-bold text-slate-400 tracking-widest uppercase text-center">
                      {sp.name}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
