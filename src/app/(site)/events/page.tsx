import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import { Calendar, MapPin, ArrowRight, CheckCircle2, Flag, Navigation, BookOpen, User2Icon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { byStartAsc, isEventPast, todayJakarta } from "@/lib/events";

export const metadata: Metadata = {
  title: "Jadwal Event & Kompetisi",
  description: "Kalender kegiatan resmi, latihan bersama, dan kejuaraan orienteering yang diselenggarakan di wilayah Provinsi DKI Jakarta.",
};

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
  const [{ data: eventsData, error }, resultsRes] = await Promise.all([
    supabase.from('events').select('*').order('starts_at', { ascending: true, nullsFirst: false }),
    supabase.from('event_results').select('event_id'),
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

  return (
    <div className="pt-32 pb-24 min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">

        {/* 1. Minimalist Header */}
        <section className="mb-20 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center justify-center gap-4 mb-6">
            <div className="w-8 h-0.5 bg-foni-navy"></div>
            <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Jadwal & Agenda Resmi</span>
            <div className="w-8 h-0.5 bg-foni-navy"></div>
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-black text-slate-900 mb-6 tracking-tighter leading-[1.1]">
            Event & <span className="text-foni-navy">Kompetisi</span>
          </h1>
          <p className="text-lg md:text-xl text-slate-500 font-light leading-relaxed">
            Kalender kegiatan resmi, latihan bersama, dan kejuaraan orienteering yang diselenggarakan di Provinsi DKI Jakarta.
          </p>
        </section>

        {/* Error state (opsional, hanya tampil jika query Supabase gagal) */}
        {hasError && (
          <div className="mb-12 bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
            <p className="text-red-600 font-medium text-sm">
              Terjadi kendala saat memuat data event. Silakan muat ulang halaman ini beberapa saat lagi.
            </p>
          </div>
        )}

        {/* 2. Upcoming Events - Rounded Cards */}
        <div className="mb-24">
          <div className="flex items-center gap-4 mb-10">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Kegiatan Mendatang</h2>
            <div className="h-0.5 flex-1 bg-slate-200"></div>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="bg-white rounded-4xl border border-slate-200 shadow-sm p-12 text-center">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">
                Belum ada kegiatan mendatang yang dijadwalkan saat ini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {upcomingEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="bg-white rounded-4xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 hover:border-foni-navy group hover:-translate-y-2 transition-all duration-500 flex flex-col"
                >
                  <Link href={`/events/${evt.id}`} className="contents">
                    <div className="h-60 relative overflow-hidden bg-slate-100 p-3">
                      <div className="relative w-full h-full rounded-[1.25rem] overflow-hidden">
                        <Image
                          src={evt.image || '/logo/logofonidki.png'}
                          alt={evt.title || 'Event FORI DKI Jakarta'}
                          fill
                          className="object-cover grayscale-[0.2] group-hover:grayscale-0 group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-slate-900/60 to-transparent"></div>
                      </div>

                      {evt.status === 'registration_open' && (
                        <div className="absolute top-6 left-6 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full text-xs font-bold text-foni-navy shadow-sm flex items-center gap-2 z-10">
                          <span className="w-2 h-2 rounded-full bg-foni-orange animate-pulse"></span>
                          Daftar Buka
                        </div>
                      )}
                      {evt.status === 'ongoing' && (
                        <span className="inline-flex items-center gap-2 bg-foni-orange/15 px-3 py-1 rounded-full text-[11px] font-bold text-amber-800 uppercase tracking-wider"><span className="w-1.5 h-1.5 rounded-full bg-foni-orange animate-pulse" />Sedang berlangsung</span>
                      )}
                      {evt.status === 'upcoming' && (
                        <div className="absolute top-6 left-6 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full text-xs font-bold text-slate-500 shadow-sm flex items-center gap-2 z-10">
                          <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                          Coming Soon
                        </div>
                      )}

                      {/* Category Badge */}
                      {evt.category && (
                        <div className={`absolute top-6 right-6 px-4 py-2 rounded-full text-xs font-bold shadow-sm backdrop-blur-md z-10 flex items-center gap-1.5 ${
                          evt.category === 'Workshop'
                            ? 'bg-amber-500/90 text-white'
                            : 'bg-blue-600/90 text-white'
                        }`}>
                          {evt.category === 'Workshop' ? <BookOpen className="w-3 h-3" /> : <Flag className="w-3 h-3" />}
                          {evt.category}
                        </div>
                      )}
                    </div>

                    <div className="p-8 flex flex-col flex-1">
                      <div className="flex items-center gap-3 text-foni-orange font-bold text-xs uppercase tracking-widest mb-4">
                        <Calendar className="w-4 h-4" />
                        {evt.date || 'Tanggal belum ditentukan'}
                      </div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-6 leading-tight group-hover:text-foni-navy transition-colors line-clamp-2">
                        {evt.title || 'Judul event belum tersedia'}
                      </h3>
                      <div className="space-y-4 mb-8 mt-auto">
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium line-clamp-1">{evt.location || 'Lokasi belum ditentukan'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <Flag className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium">{evt.type || '-'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600 text-sm">
                          <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                            <User2Icon className="w-4 h-4 text-slate-400" />
                          </div>
                          <span className="font-medium line-clamp-1">{evt.organizer || '-'}</span>
                        </div>
                      </div>
                    </div>
                  </Link>

                  {/* Tombol aksi, di luar Link supaya tidak nested */}
                  <div className="px-8 pb-8 -mt-2">
                    {evt.status === 'registration_open' && evt.registration_link ? (
                      <a
                        href={evt.registration_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer w-full py-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 bg-foni-navy text-white hover:bg-slate-800"
                      >
                        Daftar Sekarang
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    ) : (
                      <Link
                        href={`/events/${evt.id}`}
                        className="cursor-pointer w-full py-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 bg-slate-100 text-slate-700 hover:bg-slate-200"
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
          <div className="flex items-center gap-4 mb-10">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Kegiatan Sebelumnya</h2>
            <div className="h-0.5 flex-1 bg-slate-200"></div>
          </div>

          {pastEvents.length === 0 ? (
            <div className="bg-white rounded-4xl border border-slate-200 shadow-sm p-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">
                Belum ada riwayat kegiatan yang tercatat.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-4xl border border-slate-200 shadow-sm p-6 md:p-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {pastEvents.map((evt) => (
                  <Link
                    href={`/events/${evt.id}`}
                    key={evt.id}
                    className="cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-6 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-white hover:border-foni-navy hover:shadow-md transition-all duration-300"
                  >
                    <div>
                      <div className="flex items-center gap-3 mb-2 text-xs font-bold uppercase tracking-widest">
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
                      <h3 className="text-xl font-bold text-slate-800 group-hover:text-foni-navy transition-colors mb-4 sm:mb-0">
                        {evt.title || 'Judul event belum tersedia'}
                      </h3>
                    </div>
                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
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
