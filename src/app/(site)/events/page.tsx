import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { sectionMetadata } from "@/lib/pageMeta";
import { Calendar, MapPin, ArrowRight, CheckCircle2, Flag, Navigation, BookOpen, User2Icon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { byStartAsc, isEventPast, todayJakarta } from "@/lib/events";
import { fetchKalenderSettings } from "@/lib/siteSettings";
import { timeLabel, type CalItem, type KalenderRow } from "@/lib/kalender";
import KalenderKegiatan from "@/components/events/KalenderKegiatan";

export const metadata: Metadata = sectionMetadata("events");

// Define Event Type
type AppEvent = {
  id: string;
  title: string;
  date: string;
  location: string;
  type: string;
  category: string;
  status: string;
  image: string | null;
  is_past: boolean;
  starts_at: string | null;
  ends_at: string | null;
  registration_link: string | null;
  organizer: string | null;
};

export const revalidate = 60; // Revalidate every 60 seconds

export default async function EventsPage() {
  // Fetch events from Supabase
  const [{ data: eventsData, error }, resultsRes, kalender, kalenderRes] = await Promise.all([
    supabase.from('events').select('*').order('starts_at', { ascending: true, nullsFirst: false }),
    supabase.from('event_results').select('event_id'),
    fetchKalenderSettings(supabase),
    supabase.from('kalender_kegiatan').select('*').eq('is_published', true).order('starts_on').limit(1000),
  ]);
  // Hitung berkas hasil per event (abaikan bila tabel belum ada)
  const resultCount = new Map<string, number>();
  for (const r of (resultsRes.error ? [] : resultsRes.data ?? []) as { event_id: string }[]) resultCount.set(r.event_id, (resultCount.get(r.event_id) ?? 0) + 1);

  if (error) {
    console.error("Failed to fetch events:", error);
  }

  const allEvents = (eventsData || []) as AppEvent[];
  const today = todayJakarta();

  // Status lewat/akan datang dihitung dari tanggal, bukan flag manual.
  const upcomingEvents = allEvents
    .filter((evt) => !isEventPast(evt, today))
    .sort(byStartAsc); // tanggal terdekat dulu

  const pastEvents = allEvents
    .filter((evt) => isEventPast(evt, today))
    .sort((a, b) => byStartAsc(b, a)); // paling baru dulu

  const hasError = !!error;

  // Kalender: agenda dari menu Kalender + event (bila diaktifkan), disaring jenis yang dipilih pengurus.
  const calItems: CalItem[] = [
    ...((kalenderRes.error ? [] : kalenderRes.data ?? []) as KalenderRow[]).map((k) => ({
      id: `k-${k.id}`, title: k.title, kind: k.kind, start: k.starts_on, end: k.ends_on ?? k.starts_on,
      time: timeLabel(k.start_time, k.end_time), location: k.location, href: k.link,
    })),
    ...(kalender.show_events ? allEvents.filter((e) => e.starts_at).map((e) => ({
      id: `e-${e.id}`, title: e.title, kind: (e.category === 'Workshop' ? 'workshop' : 'kompetisi') as CalItem['kind'],
      start: e.starts_at!, end: e.ends_at ?? e.starts_at!, time: null, location: e.location, href: `/events/${e.id}`,
    })) : []),
  ].filter((i) => kalender.kinds.includes(i.kind));

  return (
    <div className="pt-28 pb-16 md:pt-32 md:pb-24 min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-5 md:px-6">

        {/* 1. Minimalist Header */}
        <section className="mb-10 md:mb-20 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center justify-center gap-3 md:gap-4 mb-3 md:mb-6">
            <div className="w-6 md:w-8 h-0.5 bg-foni-navy"></div>
            <span className="text-[11px] md:text-sm font-bold text-slate-400 uppercase tracking-widest">Jadwal & Agenda Resmi</span>
            <div className="w-6 md:w-8 h-0.5 bg-foni-navy"></div>
          </div>
          <h1 className="text-[32px] sm:text-5xl md:text-7xl font-black text-slate-900 mb-3 md:mb-6 tracking-tight md:tracking-tighter leading-[1.1]">
            Event & <span className="text-foni-navy">Kompetisi</span>
          </h1>
          <p className="mx-auto max-w-md md:max-w-none text-sm md:text-xl text-slate-500 font-light leading-relaxed">
            Kalender kegiatan resmi, latihan bersama, dan kejuaraan orienteering yang diselenggarakan di Provinsi DKI Jakarta.
          </p>
        </section>

        {/* Error state (opsional, hanya tampil jika query Supabase gagal) */}
        {hasError && (
          <div className="mb-8 md:mb-12 bg-red-50 border border-red-200 rounded-2xl p-4 md:p-6 text-center">
            <p className="text-red-600 font-medium text-sm">
              Terjadi kendala saat memuat data event. Silakan muat ulang halaman ini beberapa saat lagi.
            </p>
          </div>
        )}

        {kalender.enabled ? <KalenderKegiatan items={calItems} today={today} title={kalender.title} description={kalender.description} kinds={kalender.kinds} /> : null}

        {/* 2. Upcoming Events - Rounded Cards */}
        <div className="mb-12 md:mb-24">
          <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-10">
            <h2 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight">Kegiatan Mendatang</h2>
            <div className="h-0.5 flex-1 bg-slate-200"></div>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="bg-white rounded-2xl md:rounded-4xl border border-slate-200 shadow-sm px-5 py-7 md:p-12 text-center">
              <Calendar className="w-7 h-7 md:w-10 md:h-10 text-slate-300 mx-auto mb-2 md:mb-4" />
              <p className="text-sm md:text-base text-slate-500 font-medium">
                Belum ada kegiatan mendatang yang dijadwalkan saat ini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
              {upcomingEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="bg-white rounded-3xl md:rounded-4xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 hover:border-foni-navy group md:hover:-translate-y-2 transition-all duration-500 flex flex-col"
                >
                  <Link href={`/events/${evt.id}`} className="contents">
                    <div className="h-44 md:h-60 relative overflow-hidden bg-slate-100 p-2 md:p-3">
                      <div className="relative w-full h-full rounded-2xl md:rounded-[1.25rem] overflow-hidden">
                        <Image
                          src={evt.image || '/logo/logofonidki.png'}
                          alt={evt.title || 'Event FORI DKI Jakarta'}
                          fill
                          className="object-cover grayscale-[0.2] group-hover:grayscale-0 group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-slate-900/60 to-transparent"></div>
                      </div>

                      {evt.status === 'registration_open' && (
                        <div className="absolute top-4 left-4 md:top-6 md:left-6 bg-white/95 backdrop-blur-md px-3 py-1.5 md:px-4 md:py-2 rounded-full text-[11px] md:text-xs font-bold text-foni-navy shadow-sm flex items-center gap-2 z-10">
                          <span className="w-2 h-2 rounded-full bg-foni-orange animate-pulse"></span>
                          Daftar Buka
                        </div>
                      )}
                      {evt.status === 'ongoing' && (
                        <span className="inline-flex items-center gap-2 bg-foni-orange/15 px-3 py-1 rounded-full text-[11px] font-bold text-amber-800 uppercase tracking-wider"><span className="w-1.5 h-1.5 rounded-full bg-foni-orange animate-pulse" />Sedang berlangsung</span>
                      )}
                      {evt.status === 'upcoming' && (
                        <div className="absolute top-4 left-4 md:top-6 md:left-6 bg-white/95 backdrop-blur-md px-3 py-1.5 md:px-4 md:py-2 rounded-full text-[11px] md:text-xs font-bold text-slate-500 shadow-sm flex items-center gap-2 z-10">
                          <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                          Coming Soon
                        </div>
                      )}

                      {/* Category Badge */}
                      {evt.category && (
                        <div className={`absolute top-4 right-4 md:top-6 md:right-6 px-3 py-1.5 md:px-4 md:py-2 rounded-full text-[11px] md:text-xs font-bold shadow-sm backdrop-blur-md z-10 flex items-center gap-1.5 ${
                          evt.category === 'Workshop'
                            ? 'bg-amber-500/90 text-white'
                            : 'bg-blue-600/90 text-white'
                        }`}>
                          {evt.category === 'Workshop' ? <BookOpen className="w-3 h-3" /> : <Flag className="w-3 h-3" />}
                          {evt.category}
                        </div>
                      )}
                    </div>

                    <div className="p-5 md:p-8 flex flex-col flex-1">
                      <div className="flex items-center gap-2 md:gap-3 text-foni-orange font-bold text-[11px] md:text-xs uppercase tracking-widest mb-2 md:mb-4">
                        <Calendar className="w-4 h-4" />
                        {evt.date || 'Tanggal belum ditentukan'}
                      </div>
                      <h3 className="text-lg md:text-2xl font-bold text-slate-900 mb-4 md:mb-6 leading-snug md:leading-tight group-hover:text-foni-navy transition-colors line-clamp-2">
                        {evt.title || 'Judul event belum tersedia'}
                      </h3>
                      <div className="space-y-2 md:space-y-4 mb-5 md:mb-8 mt-auto">
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium line-clamp-1">{evt.location || 'Lokasi belum ditentukan'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <Flag className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium">{evt.type || '-'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <User2Icon className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium line-clamp-1">{evt.organizer || '-'}</span>
                        </div>
                      </div>
                    </div>
                  </Link>

                  {/* Tombol aksi, di luar Link supaya tidak nested */}
                  <div className="px-5 pb-5 md:px-8 md:pb-8 -mt-2">
                    {evt.status === 'registration_open' && evt.registration_link ? (
                      <a
                        href={evt.registration_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer w-full py-3 md:py-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 bg-foni-navy text-white hover:bg-slate-800"
                      >
                        Daftar Sekarang
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    ) : (
                      <Link
                        href={`/events/${evt.id}`}
                        className="cursor-pointer w-full py-3 md:py-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 bg-slate-100 text-slate-700 hover:bg-slate-200"
                      >
                        Detail Info
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Past Events - Clean List/Timeline */}
        <div>
          <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-10">
            <h2 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight">Kegiatan Sebelumnya</h2>
            <div className="h-0.5 flex-1 bg-slate-200"></div>
          </div>

          {pastEvents.length === 0 ? (
            <div className="bg-white rounded-2xl md:rounded-4xl border border-slate-200 shadow-sm px-5 py-7 md:p-12 text-center">
              <CheckCircle2 className="w-7 h-7 md:w-10 md:h-10 text-slate-300 mx-auto mb-2 md:mb-4" />
              <p className="text-sm md:text-base text-slate-500 font-medium">
                Belum ada riwayat kegiatan yang tercatat.
              </p>
            </div>
          ) : (
            <div className="md:bg-white md:rounded-4xl md:border md:border-slate-200 md:shadow-sm md:p-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-6">
                {pastEvents.map((evt) => (
                  <Link
                    href={`/events/${evt.id}`}
                    key={evt.id}
                    className="cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-6 p-4 md:p-6 rounded-2xl border border-slate-200 md:border-slate-100 bg-white md:bg-slate-50 hover:bg-white hover:border-foni-navy hover:shadow-md transition-all duration-300"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-1.5 md:mb-2 text-[11px] md:text-xs font-bold uppercase tracking-widest">
                        {resultCount.get(evt.id) ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-foni-orange/15 px-2 py-1 text-[10px] text-foni-navy">Hasil tersedia</span>
                        ) : null}
                        {evt.category && (
                          <span className={`px-2 py-1 rounded-md text-[10px] ${
                            evt.category === 'Workshop' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {evt.category}
                          </span>
                        )}
                        <div className="flex items-center gap-1 text-slate-400">
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                          {evt.date || 'Tanggal tidak tercatat'}
                        </div>
                      </div>
                      <h3 className="text-base md:text-xl font-bold leading-snug text-slate-800 group-hover:text-foni-navy transition-colors sm:mb-0">
                        {evt.title || 'Judul event belum tersedia'}
                      </h3>
                    </div>
                    <div className="flex flex-wrap sm:flex-col sm:items-end gap-2 shrink-0">
                      <div className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600">
                        <MapPin className="w-3 h-3 text-foni-orange" /> {evt.location || 'Lokasi belum ditentukan'}
                      </div>
                      <div className="inline-flex items-center gap-2 bg-foni-navy/5 px-3 py-1.5 rounded-lg border border-foni-navy/10 text-xs font-bold text-foni-navy">
                        <Navigation className="w-3 h-3" /> {evt.type || '-'}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
