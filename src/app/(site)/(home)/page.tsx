import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Map,
  Users,
  Trophy,
  Flag,
  Calendar,
  Activity,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { byStartAsc, isEventPast, todayJakarta } from "@/lib/events";
import HeroVideo from "@/components/home/HeroVideo";
import HeroSlides from "@/components/home/HeroSlides";
import TopoPattern from "@/components/TopoPattern";
import { fetchHero, fetchInstagramSettings } from "@/lib/siteSettings";
import { fetchInstagramFeed } from "@/lib/instagram";
import InstagramSection from "@/components/home/InstagramSection";
import { SITE_URL } from "@/lib/site";
import { fetchMenuSettings } from "@/lib/siteMenu";
import { PENGCAB_LIST } from "@/lib/pengcab";
import { FeaturedEventCard, UpcomingEventCard } from "@/components/events/EventCards";

export const revalidate = 60;

// Section SPORTident sementara disembunyikan atas permintaan (2026-11-29).
const SHOW_TIMING_SECTION = false;

export default async function Home() {
  type UpcomingEvent = {
    id: string;
    title: string;
    date: string;
    location: string;
    type: string;
    category: string;
    status: string;
    image: string | null;
    starts_at: string | null;
    ends_at: string | null;
    registration_link: string | null;
    organizer: string | null;
    is_past: boolean;
    results_published_at: string | null;
  };

  const [
    { count: athletesCount },
    { count: clubsCount },
    { count: mapsCount },
    { data: allEventsData },
    { data: partnersData },
    hero,
    { data: latestNewsData },
  ] = await Promise.all([
    supabase.from("athletes").select("id", { count: "exact", head: true }),
    supabase
      .from("klub")
      .select("id", { count: "exact", head: true })
      .eq("registered", true),
    supabase.from("galeripeta").select("id", { count: "exact", head: true }),
    supabase
      .from("events")
      .select("id,title,date,location,type,category,status,image,starts_at,ends_at,registration_link,organizer,is_past,results_published_at")
      .order("starts_at", { ascending: true, nullsFirst: false }),
    supabase
      .from("partners")
      .select("id, name, logo, link")
      .eq("kind", "partner")
      .eq("is_active", true)
      .order("sort_order"),
    fetchHero(supabase),
    supabase
      .from("berita")
      .select("id,slug,title,excerpt,category,image,published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(4),
  ]);

  type LatestNews = { id: string; slug: string; title: string; excerpt: string | null; category: string | null; image: string | null; published_at: string };
  const [headline, ...moreNews] = (latestNewsData ?? []) as LatestNews[];
  const newsDate = (d: string) =>
    new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

  const [menu, igSettings] = await Promise.all([fetchMenuSettings(), fetchInstagramSettings(supabase)]);
  // Instagram: hanya tampil bila diaktifkan & akun terhubung (data di-cache 1 jam; gagal → disembunyikan).
  const igFeed = igSettings.enabled ? await fetchInstagramFeed(igSettings.count) : null;
  const partners = (partnersData ?? []) as { id: string; name: string; logo: string | null; link: string | null }[];

  const today = todayJakarta();
  const allEvents = (allEventsData || []) as UpcomingEvent[];
  const pastEventsCount = allEvents.filter((evt) => isEventPast(evt, today)).length;
  const upcomingEvents = allEvents
    .filter((evt) => !isEventPast(evt, today))
    .sort(byStartAsc)
    .slice(0, 4); // 1 sorotan + 3 kartu
  const siteUrl = SITE_URL;
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "FONI Pengprov DKI Jakarta",
    url: siteUrl,
    logo: `${siteUrl}/logo/LOGO_FONI_DKI.jpg`,
    sameAs: [],
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "FONI Pengprov DKI Jakarta",
    url: siteUrl,
    inLanguage: "id-ID",
  };

  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      {/* 1. Hero Section - Centered Modern Floating */}
      <section className="pt-32 px-4 sm:px-6 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-600 mb-6 sm:mb-8 shadow-sm hover:shadow-md transition-shadow cursor-default">
          <span className="w-2 h-2 rounded-full bg-foni-orange animate-pulse" />
           Situs Resmi FONI DKI Jakarta
        </div>

        <h1 className="text-[3.5rem] leading-[0.9] sm:text-6xl md:text-7xl lg:text-[5rem] text-slate-900 tracking-tighter md:leading-[0.9] mb-6 px-2 uppercase transform -skew-x-6 drop-shadow-sm font-(family-name:--font-russo-one)">
          Satu{" "}
          <span className="text-transparent bg-clip-text bg-linear-to-r from-foni-navy via-blue-700 to-cyan-500 drop-shadow-md">
            Peta
          </span>{" "}
          <br className="hidden md:block" />
          Seribu{" "}
          <span className="text-transparent bg-clip-text bg-linear-to-r from-foni-orange to-red-600 drop-shadow-md">Sinergi</span>
        </h1>

        <p className="text-base sm:text-lg md:text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed font-medium mb-8 sm:mb-10 px-2">
         Menyediakan informasi seputar event, pelatihan hingga kompetisi bertaraf Daerah, Nasional serta Internasional, Klub klub terdaftar hingga berita berita perkembangan orienteering di DKI Jakarta maupun Nasional.
        </p>
       
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 px-4 sm:px-0">
          {menu.keanggotaan ? (
          <Link
            href="/keanggotaan"
            className="w-full sm:w-auto bg-foni-navy text-white px-8 py-4 rounded-full font-bold hover:bg-slate-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1 flex items-center justify-center gap-2 group"
          >
            Jelajahi Klub{" "}
            <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </Link>
          ) : null}
          {menu.profil ? (
          <Link
            href="/profil"
            className="w-full sm:w-auto bg-white text-slate-700 border border-slate-200 px-8 py-4 rounded-full font-bold hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center justify-center gap-2"
          >
            Tentang Kami
          </Link>
          ) : null}
        </div>
      </section>

      {/* 2. Massive Rounded Hero Video & Floating Stats */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 sm:mt-16 relative z-10 mb-16 md:mb-24">
        {/* Main Video */}
        {hero.kind === "images" && hero.images.length ? <HeroSlides images={hero.images} /> : <HeroVideo youtubeId={hero.kind === "youtube" ? hero.youtube_id : null} videoUrl={hero.kind === "video" ? hero.video_url : null} />}

        {/* Stats Cards (Moved Below Video, Minimalist UI & Informative) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mt-6 sm:mt-8 relative z-20">
          <div className="bg-white rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8 border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-slate-200/50 flex flex-col items-center text-center transition-all duration-300 group">
            <span className="inline-flex w-10 h-10 md:w-12 md:h-12 items-center justify-center rounded-xl md:rounded-2xl bg-blue-50 text-foni-navy mb-4 md:mb-5 group-hover:scale-110 group-hover:bg-blue-100 transition-transform">
              <Users className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2} />
            </span>
            <div className="font-black text-3xl sm:text-4xl md:text-5xl text-slate-900 leading-[1.1] tracking-tighter">
              {athletesCount ?? 0}
              <span className="text-foni-orange text-[0.6em] align-super">
                +
              </span>
            </div>
            <div className="mt-2 text-[10px] md:text-xs font-bold text-slate-800 tracking-[0.05em] uppercase">
              Atlet Aktif
            </div>
            <p className="mt-2 md:mt-3 text-[10px] md:text-xs text-slate-500 leading-relaxed hidden sm:block">
              Berlatih dan terdaftar resmi di bawah binaan klub se-DKI Jakarta.
            </p>
          </div>

          <div className="bg-white rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8 border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-slate-200/50 flex flex-col items-center text-center transition-all duration-300 group">
            <span className="inline-flex w-10 h-10 md:w-12 md:h-12 items-center justify-center rounded-xl md:rounded-2xl bg-orange-50 text-foni-orange mb-4 md:mb-5 group-hover:scale-110 group-hover:bg-orange-100 transition-transform">
              <Flag className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2} />
            </span>
            <div className="font-black text-3xl sm:text-4xl md:text-5xl text-slate-900 leading-[1.1] tracking-tighter">
              {clubsCount ?? 0}
            </div>
            <div className="mt-2 text-[10px] md:text-xs font-bold text-slate-800 tracking-[0.05em] uppercase">
              Klub Klub Terdaftar
            </div>
            <p className="mt-2 md:mt-3 text-[10px] md:text-xs text-slate-500 leading-relaxed hidden sm:block">
              Klub orientering terdaftar di DKI yang tersebar di 4 wilayah kota administrasi.
            </p>
          </div>

          <div className="bg-white rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8 border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-slate-200/50 flex flex-col items-center text-center transition-all duration-300 group">
            <span className="inline-flex w-10 h-10 md:w-12 md:h-12 items-center justify-center rounded-xl md:rounded-2xl bg-blue-50 text-foni-navy mb-4 md:mb-5 group-hover:scale-110 group-hover:bg-blue-100 transition-transform">
              <Map className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2} />
            </span>
            <div className="font-black text-3xl sm:text-4xl md:text-5xl text-slate-900 leading-[1.1] tracking-tighter">
              {mapsCount ?? 0}
            </div>
            <div className="mt-2 text-[10px] md:text-xs font-bold text-slate-800 tracking-[0.05em] uppercase">
              Peta di wilayah Jakarta
            </div>
            <p className="mt-2 md:mt-3 text-[10px] md:text-xs text-slate-500 leading-relaxed hidden sm:block">
              Wilayah yang sudah dipetakan untuk kompetisi dan latihan rutin.
            </p>
          </div>

          <div className="bg-white rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8 border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-slate-200/50 flex flex-col items-center text-center transition-all duration-300 group">
            <span className="inline-flex w-10 h-10 md:w-12 md:h-12 items-center justify-center rounded-xl md:rounded-2xl bg-orange-50 text-foni-orange mb-4 md:mb-5 group-hover:scale-110 group-hover:bg-orange-100 transition-transform">
              <Trophy className="w-5 h-5 md:w-6 md:h-6" strokeWidth={2} />
            </span>
            <div className="font-black text-3xl sm:text-4xl md:text-5xl text-slate-900 leading-[1.1] tracking-tighter">
              {pastEventsCount ?? 0}
            </div>
            <div className="mt-2 text-[10px] md:text-xs font-bold text-slate-800 tracking-[0.05em] uppercase">
              Event & Kompetisi
            </div>
            <p className="mt-2 md:mt-3 text-[10px] md:text-xs text-slate-500 leading-relaxed hidden sm:block">
              Event maupun Kompetisi yang berhasil diselenggarakan oleh FONI DKI.
            </p>
          </div>
        </div>
      </section>

      {/* 3. FONI DKI About (2 Column Section) */}
      <section className="py-16 sm:py-20 md:py-32 relative">
        {/* Parallax Section Background */}
        <div 
          className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat bg-fixed max-lg:bg-scroll"
          style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1558978325-ead63dff09cb?q=80&w=2070&auto=format&fit=crop)' }}
        ></div>
        <div className="absolute inset-0 bg-white/85"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 sm:gap-12 lg:gap-16 items-center">
            {/* Left Col: Image Mosaic/Visual */}
            <div className="relative w-full max-w-100 mx-auto lg:max-w-none">
              <div className="absolute top-4 sm:top-10 -left-4 sm:-left-10 w-24 sm:w-40 h-24 sm:h-40 bg-foni-orange/10 rounded-full blur-2xl sm:blur-3xl overflow-hidden"></div>
              <div className="absolute bottom-4 sm:bottom-10 -right-4 sm:-right-10 w-24 sm:w-40 h-24 sm:h-40 bg-foni-navy/10 rounded-full blur-2xl sm:blur-3xl overflow-hidden"></div>

              <div className="relative w-full aspect-4/5 md:aspect-square bg-slate-200 rounded-3xl md:rounded-[3rem] overflow-hidden shadow-2xl">
                <Image
                  src="/logo/logofonidki.png"
                  alt="Tentang FONI DKI"
                  fill
                  className="object-contain p-6 sm:p-10 md:p-12"
                />

                {/* Decorative Elements */}
                <div className="absolute top-4 left-4 sm:top-8 sm:left-8 bg-white/90 backdrop-blur-md px-4 py-3 sm:px-6 sm:py-4 rounded-xl sm:rounded-2xl shadow-lg border border-white/20">
                  <div className="text-xl sm:text-3xl font-black text-foni-navy tracking-tighter">
                    2018
                  </div>
                  <div className="text-[8px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    Tahun Di Deklarasikan
                  </div>
                </div>
              </div>
            </div>

            {/* Right Col: Text Content */}
            <div className="flex flex-col justify-center px-2 sm:px-0">
              <div className="inline-flex items-center gap-3 mb-6">
                <div className="w-8 h-0.5 bg-foni-orange"></div>
                <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">
                  Tentang Kami
                </span>
              </div>

              <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-6 tracking-tight leading-[1.15]">
                Menjadi Barometer <br />
                <span className="text-foni-navy">
                  Orienteering Nasional
                </span>
              </h2>

              <p className="text-lg text-slate-600 leading-relaxed mb-6 font-medium">
                Federasi Orienteering Nasional Indonesia (FONI) Pengurus
                Provinsi DKI Jakarta adalah induk organisasi olahraga
                orienteering di tingkat ibu kota yang bernaung di bawah KORMI
                DKI Jakarta.
              </p>

              <p className="text-lg text-slate-500 leading-relaxed mb-8 font-light">
                Kami berkomitmen untuk terus mempopulerkan olahraga navigasi ini
                ke berbagai kalangan guna mencetak atlet tangguh yang cerdas
                bernavigasi.
              </p>

              <ul className="space-y-4 mb-10">
                {[
                  "Pendataan Klub serta Pembinaan Atlet Berkelanjutan",
                  "Standarisasi Peta",
                  "Sistem Penyelenggaraan Kompetisi",
                ].map((item, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 text-slate-700 font-bold text-sm"
                  >
                    <div className="w-6 h-6 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4 text-green-500" />
                    </div>
                    {item}
                  </li>
                ))}
              </ul>

              {menu.profil ? (
              <Link
                href="/profil"
                className="w-fit bg-slate-900 text-white px-8 py-4 rounded-full font-bold text-sm uppercase tracking-widest hover:bg-foni-navy transition-all flex items-center gap-3 group shadow-lg hover:shadow-xl hover:-translate-y-1"
              >
                Profil Organisasi{" "}
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Supported Logos */}
      <section className="py-12 sm:py-16 md:py-24 max-w-7xl mx-auto px-4 sm:px-6">
        <p className="text-center text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-8 sm:mb-10">
          Dinaungi oleh
        </p>
        <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
          {partners.map((partner) => (
            <div
              key={partner.id}
              className="basis-[calc(50%-0.5rem)] sm:basis-[calc(25%-1.125rem)] bg-white rounded-4xl border border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 p-4 sm:p-6 flex flex-col items-center justify-center gap-3 group hover:-translate-y-0.5"
            >
              <div className="w-full max-w-40 h-14 sm:h-16 flex items-center justify-center">
                <Image
                  src={partner.logo ?? "/logo/logofonidki.png"}
                  alt={partner.name}
                  width={220}
                  height={80}
                  className="w-auto h-full object-contain opacity-80 group-hover:opacity-100 transition-opacity"
                  unoptimized
                />
              </div>
              <span className="text-xs sm:text-sm font-bold text-slate-600 tracking-tight text-center group-hover:text-slate-900 transition-colors">
                {partner.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 4b. Pengurus Cabang (logo Pengcab per wilayah) */}
      <section className="-mt-4 pb-12 sm:-mt-6 sm:pb-16 md:-mt-10 md:pb-24 max-w-7xl mx-auto px-4 sm:px-6">
        <p className="text-center text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-8 sm:mb-10">
          Pengurus Cabang
        </p>
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {PENGCAB_LIST.map((p) => {
            const body = (
              <>
                <div className="flex h-14 w-full max-w-40 items-center justify-center sm:h-16">
                  <Image src={p.logo} alt={`Logo FONI Pengcab ${p.region}`} width={232} height={80} unoptimized className="h-full w-auto max-w-full object-contain opacity-80 transition-opacity group-hover:opacity-100" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-slate-600 tracking-tight text-center group-hover:text-slate-900 transition-colors">{p.region}</span>
              </>
            );
            const cls = "group flex flex-col items-center justify-center gap-3 rounded-4xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-6";
            return menu.keanggotaan ? (
              <Link key={p.region} href="/keanggotaan" className={cls} aria-label={`Klub di wilayah ${p.region}`}>{body}</Link>
            ) : (
              <div key={p.region} className={cls}>{body}</div>
            );
          })}
        </div>
      </section>

      {menu.events ? (<>
      {/* 5. Kegiatan Mendatang: event terdekat disorot + 3 kartu (komponen sama dengan /events) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mb-16 sm:mb-20 md:mb-32">
        <div className="flex items-end justify-between gap-4 mb-6 sm:mb-10 px-2 sm:px-0">
          <div>
            <div className="flex items-center gap-3 mb-3 sm:mb-4">
              <div className="w-8 h-0.5 bg-foni-orange"></div>
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Agenda Resmi</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight">Kegiatan Mendatang</h2>
          </div>
          <Link
            href="/events"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-bold text-foni-navy transition-colors hover:border-foni-navy hover:bg-foni-navy hover:text-white"
          >
            Semua jadwal
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {upcomingEvents.length > 0 ? (
          <div className="space-y-5 md:space-y-6">
            <FeaturedEventCard e={upcomingEvents[0]} today={today} />
            {upcomingEvents.length > 1 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
                {upcomingEvents.slice(1).map((evt) => <UpcomingEventCard key={evt.id} e={evt} today={today} />)}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-6 md:px-8">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-400"><Calendar className="h-6 w-6" /></span>
            <p className="flex-1 text-sm font-medium text-slate-500 md:text-[15px]">Belum ada kegiatan mendatang. Lihat riwayat kegiatan dan hasil lomba di halaman Event.</p>
          </div>
        )}
      </section>
      </>) : null}

      {/* 5b. Berita Terbaru: 1 sorotan besar + 3 ringkas */}
      {headline && menu.berita ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mb-16 sm:mb-20 md:mb-32">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-10 px-2 sm:px-0">
            <div>
              <div className="flex items-center gap-3 mb-3 sm:mb-4">
                <div className="w-8 h-0.5 bg-foni-orange"></div>
                <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Kabar Terkini</span>
              </div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight">Berita Terbaru</h2>
            </div>
            <Link
              href="/berita"
              className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-bold text-foni-navy transition-colors hover:border-foni-navy hover:bg-foni-navy hover:text-white"
            >
              Berita lainnya
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className={`grid gap-5 sm:gap-6 ${moreNews.length ? "lg:grid-cols-12" : ""}`}>
            <Link
              href={`/berita/${headline.slug}`}
              className={`group relative flex min-h-[340px] sm:min-h-[420px] overflow-hidden rounded-3xl md:rounded-[2.5rem] bg-foni-navy ${moreNews.length ? "lg:col-span-7" : ""}`}
            >
              {headline.image ? (
                <Image src={headline.image} alt={headline.title} fill priority={false} sizes="(min-width:1024px) 58vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
              <div className="relative mt-auto w-full p-6 sm:p-8 md:p-10 text-white">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
                  {headline.category ? <span className="rounded-full bg-foni-orange px-3 py-1 text-white">{headline.category}</span> : null}
                  <span className="inline-flex items-center gap-1.5 text-white/80"><Calendar className="h-3.5 w-3.5" />{newsDate(headline.published_at)}</span>
                </div>
                <h3 className="text-xl sm:text-2xl md:text-3xl font-black leading-tight line-clamp-3">{headline.title}</h3>
                {headline.excerpt ? <p className="mt-3 hidden sm:block text-sm md:text-base text-white/75 leading-relaxed line-clamp-2">{headline.excerpt}</p> : null}
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-white">
                  Baca selengkapnya <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>

            {moreNews.length ? (
              <ul className="flex flex-col divide-y divide-slate-100 rounded-3xl md:rounded-[2.5rem] border border-slate-200 bg-white px-4 sm:px-6 lg:col-span-5">
                {moreNews.map((n) => (
                  <li key={n.id}>
                    <Link href={`/berita/${n.slug}`} className="group flex items-center gap-4 py-4 sm:py-5">
                      <div className="relative h-20 w-24 sm:h-24 sm:w-32 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
                        {n.image ? <Image src={n.image} alt={n.title} fill sizes="128px" className="object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
                      </div>
                      <div className="min-w-0">
                        <div className="mb-1.5 flex items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-400">
                          {n.category ? <span className="text-foni-orange uppercase tracking-wide">{n.category}</span> : null}
                          <span>{newsDate(n.published_at)}</span>
                        </div>
                        <h3 className="text-[15px] sm:text-base font-bold leading-snug text-slate-900 line-clamp-2 group-hover:text-foni-navy">{n.title}</h3>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* 5c. Instagram FONI DKI Jakarta */}
      {igFeed && igFeed.posts.length ? <InstagramSection feed={igFeed} settings={igSettings} /> : null}

      {/* 6. Prestasi FORNAS → FORNAS IX 2027: lintasan kontrol 1–3 (Juara Umum) menuju finish Sulawesi Tengah */}
      <section className="relative overflow-hidden bg-foni-navy py-14 text-white sm:py-24">
        <TopoPattern
          className="pointer-events-none absolute inset-0 h-full w-full"
          width={1200} height={560}
          peaks={[{ x: 1040, y: 120, r: 300, rings: 12, seed: 3.3 }, { x: 160, y: 520, r: 260, rings: 10, seed: 1.7 }]}
          opacity={0.07}
        />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Kiri: pernyataan + lintasan menuju FORNAS IX */}
            <div className="lg:col-span-7">
              <p className="text-[13px] font-semibold text-foni-orange">Road to FORNAS IX · Sulawesi Tengah 2027</p>
              <h2 className="mt-4 max-w-xl text-[32px] font-black leading-[1.1] tracking-tight sm:text-5xl">
                Juara Umum tiga kali. Berikutnya, Sulawesi Tengah.
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/70 sm:text-base">
                Setelah mempertahankan gelar Juara Umum di Sumatera Selatan, Jawa Barat, dan Nusa Tenggara Barat, FONI Pengprov DKI Jakarta
                kini menyiapkan atlet terbaiknya menuju FORNAS IX 2027 di Sulawesi Tengah melalui rangkaian pra seleksi.
              </p>

              {/* Lintasan: kontrol 1–3 sudah dilalui, finish = FORNAS IX 2027 */}
              <ol className="mt-10 grid max-w-2xl grid-cols-4" aria-label="Rekam jejak Juara Umum FORNAS dan target berikutnya">
                {[
                  { n: "1", place: "Sumsel", year: "2021", note: "Juara Umum" },
                  { n: "2", place: "Jabar", year: "2023", note: "Juara Umum" },
                  { n: "3", place: "NTB", year: "2025", note: "Juara Umum" },
                  { n: "", place: "Sulteng", year: "2027", note: "Target berikutnya" },
                ].map((c, i, arr) => (
                  <li key={c.year} className="relative">
                    {i < arr.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={`absolute left-7 right-0 top-[13px] ${i === arr.length - 2 ? "border-t-2 border-dashed border-foni-orange/70" : "h-px bg-[#e0399b]/70"}`}
                      />
                    ) : null}
                    {c.n ? (
                      <span className="relative flex h-[27px] w-[27px] items-center justify-center rounded-full border-2 border-[#e0399b] bg-foni-navy text-[11px] font-bold text-white">{c.n}</span>
                    ) : (
                      <span className="relative flex h-[27px] w-[27px] items-center justify-center rounded-full border-2 border-foni-orange bg-foni-navy" title="Finish">
                        <span className="h-[15px] w-[15px] rounded-full border-2 border-foni-orange" />
                      </span>
                    )}
                    <span className={`mt-3 block text-[13px] font-bold sm:text-[15px] ${c.n ? "" : "text-foni-orange"}`}>{c.place} {c.year}</span>
                    <span className="block text-[11.5px] text-white/55 sm:text-[12.5px]">{c.note}</span>
                  </li>
                ))}
              </ol>

              <Link
                href="/events"
                className="mt-10 inline-flex items-center gap-2 rounded-full bg-foni-orange px-5 py-2.5 text-[14px] font-bold text-foni-navy transition-colors hover:bg-white"
              >
                Ikuti perjalanan Road to FORNAS IX <span aria-hidden="true">→</span>
              </Link>
            </div>

            {/* Kanan: perolehan medali terakhir + kartu tujuan berikutnya */}
            <div className="lg:col-span-5 lg:pt-2">
              <div className="border-t-2 border-white">
                <div className="flex items-baseline justify-between py-3 text-[12px] font-semibold uppercase tracking-wider text-white/55">
                  <span>Perolehan medali</span>
                  <span>FORNAS VIII · NTB 2025</span>
                </div>
                <dl className="grid grid-cols-4 divide-x divide-white/15 border-y border-white/15">
                  {[
                    { label: "Emas", value: 6, dot: "bg-[#e8b931]" },
                    { label: "Perak", value: 6, dot: "bg-[#c5ccd6]" },
                    { label: "Perunggu", value: 6, dot: "bg-[#c47a3d]" },
                  ].map((m) => (
                    <div key={m.label} className="flex flex-col gap-2 py-4 pr-3 [&:not(:first-child)]:pl-3">
                      <dt className="flex items-center gap-2 text-[12.5px] text-white/75">
                        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${m.dot}`} />
                        {m.label}
                      </dt>
                      <dd className="text-3xl font-black tabular-nums tracking-tight">{m.value}</dd>
                    </div>
                  ))}
                  <div className="flex flex-col gap-2 py-4 pl-3">
                    <dt className="text-[12.5px] font-bold text-white">Total</dt>
                    <dd className="text-3xl font-black tabular-nums tracking-tight text-foni-orange">18</dd>
                  </div>
                </dl>
              </div>

              {/* Tujuan berikutnya */}
              <div className="mt-8 rounded-2xl border border-foni-orange/40 bg-white/[0.04] p-6">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-foni-orange">Berikutnya</p>
                <p className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">FORNAS IX 2027</p>
                <p className="mt-1 text-[15px] font-semibold text-white/85">Sulawesi Tengah</p>
                <div className="mt-5 flex items-center gap-3 border-t border-white/15 pt-4 text-[13.5px] text-white/75">
                  <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-foni-orange text-[12px] font-black text-foni-navy">✓</span>
                  Pra Seleksi I selesai · 13 Desember 2026
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. SPORTident Tech (Bento Box Layout) — disembunyikan sementara; ubah SHOW_TIMING_SECTION untuk menampilkan */}
      {SHOW_TIMING_SECTION ? (
      <section className="py-16 sm:py-20 md:py-32 relative mt-12 sm:mt-16 md:mt-24">
        {/* Parallax Background */}
        <div 
          className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat bg-fixed max-lg:bg-scroll"
          style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1714724983417-1211761da4bc?q=80&w=2074&auto=format&fit=crop)' }}
        ></div>
        <div className="absolute inset-0 bg-slate-50/90"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="text-center mb-10 sm:mb-12 px-2 sm:px-0">
            <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white border border-slate-200 text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 sm:mb-6 shadow-sm">
              <Timer className="w-3 h-3 sm:w-4 sm:h-4 text-foni-orange" />{" "}
              Teknologi Pewaktuan
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight">
              Berstandar Global
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Main Bento */}
            <div className="lg:col-span-2 rounded-4xl p-6 sm:p-8 md:p-12 text-white relative overflow-hidden flex flex-col justify-center group shadow-lg min-h-75 sm:min-h-100">
              <div 
                className="absolute inset-0 bg-cover bg-center bg-no-repeat bg-fixed opacity-15"
                style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1555696958-c5049b866f6f?q=80&w=2074&auto=format&fit=crop)' }}
              ></div>
              <div className="absolute inset-0 bg-[#0F172A]/90 mix-blend-multiply"></div>
              <div className="absolute inset-0 bg-linear-to-br from-[#0F172A]/95 via-[#1E3A8A]/80 to-[#1E3A8A]/90"></div>
              
              <h3 className="text-3xl md:text-4xl lg:text-5xl font-black mb-6 z-10 tracking-tight">
                SPORTident Official
              </h3>
              <p className="text-slate-200 text-lg md:text-xl leading-relaxed max-w-lg z-10 font-light">
                Memastikan akurasi split-time presisi tinggi, hasil instan, dan
                keadilan mutlak bagi seluruh peserta kompetisi orienteering.
              </p>

              {/* Decorative Station Concentric Circles */}
              <div className="absolute bottom-[-20%] right-[-10%] w-80 h-80 bg-white/5 border border-white/10 rounded-full flex items-center justify-center backdrop-blur-sm group-hover:scale-110 transition-transform duration-1000 shadow-2xl">
                <div className="w-48 h-48 border border-white/15 rounded-full flex items-center justify-center bg-white/5">
                  <div className="w-24 h-24 border border-white/20 rounded-full flex items-center justify-center bg-slate-900/40">
                    <div className="w-4 h-4 bg-red-500 rounded-full shadow-[0_0_30px_rgba(239,68,68,1)]"></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Small Bentos */}
            <div className="flex flex-col gap-6">
              <div className="bg-white rounded-4xl p-6 sm:p-8 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex-1">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center mb-6">
                  <Activity className="w-6 h-6 text-foni-orange" />
                </div>
                <h4 className="text-xl font-bold text-slate-900 mb-2">
                  Akurasi Milidetik
                </h4>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Pencatatan presisi tinggi tanpa delay saat pelari menyentuh
                  titik kontrol.
                </p>
              </div>

              <div className="bg-white rounded-4xl p-6 sm:p-8 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex-1">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center mb-6">
                  <ShieldCheck className="w-6 h-6 text-blue-600" />
                </div>
                <h4 className="text-xl font-bold text-slate-900 mb-2">
                  Keamanan Data
                </h4>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Data rute tersimpan aman di dalam SI-Card pelari secara
                  independen.
                </p>
              </div>
            </div>

            {/* Bottom Bento */}
            <div className="lg:col-span-3 bg-white rounded-4xl p-6 sm:p-8 md:p-10 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row items-center gap-6 sm:gap-8 justify-between">
              <div className="flex-1 text-center md:text-left">
                <h4 className="text-2xl font-bold text-slate-900 mb-2">
                  Live Results & Printout
                </h4>
                <p className="text-slate-500 leading-relaxed max-w-3xl">
                  Hasil cetak split-time langsung tersedia di garis finish dan
                  terintegrasi otomatis dengan layar pemantauan hasil real-time
                  di arena lomba.
                </p>
              </div>
              <div className="shrink-0">
                <div className="px-6 py-3 rounded-full bg-slate-50 border border-slate-100 text-slate-600 font-bold text-sm">
                  100% Terintegrasi
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      ) : null}

    </div>
  );
}
