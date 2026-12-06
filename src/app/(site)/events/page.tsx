import type { Metadata } from "next";
import { sectionMetadata } from "@/lib/pageMeta";
import { Calendar, CheckCircle2 } from "lucide-react";
import { FeaturedEventCard, UpcomingEventCard, PastEventList } from "@/components/events/EventCards";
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
  show_in_calendar?: boolean | null;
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

  // Kalender: agenda dari menu Kalender + event (bila diaktifkan & event tidak disembunyikan dari kalender), disaring jenis yang dipilih pengurus.
  const agendas = (kalenderRes.error ? [] : kalenderRes.data ?? []) as KalenderRow[];
  // Event yang sudah dikaitkan ke agenda terbit diwakili agenda itu (tidak tampil dua kali).
  const linkedEventIds = new Set(agendas.map((k) => k.event_id).filter(Boolean));
  const calItems: CalItem[] = [
    ...agendas.map((k) => ({
      id: `k-${k.id}`, title: k.title, kind: k.kind, start: k.starts_on, end: k.ends_on ?? k.starts_on,
      time: timeLabel(k.start_time, k.end_time), location: k.location, href: k.link ?? (k.event_id ? `/events/${k.event_id}` : null),
    })),
    ...(kalender.show_events ? allEvents.filter((e) => e.starts_at && e.show_in_calendar !== false && !linkedEventIds.has(e.id)).map((e) => ({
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

        {/* 2. Kegiatan mendatang: event terdekat disorot, sisanya grid */}
        <section className="mb-14 md:mb-24" aria-labelledby="kegiatan-mendatang">
          <SectionHead id="kegiatan-mendatang" title="Kegiatan Mendatang" count={upcomingEvents.length} note="Urut dari yang terdekat." />
          {upcomingEvents.length === 0 ? (
            <EmptyBox icon={<Calendar className="h-6 w-6" />} text="Belum ada kegiatan mendatang yang dijadwalkan saat ini." />
          ) : (
            <div className="space-y-5 md:space-y-8">
              <FeaturedEventCard e={upcomingEvents[0]} today={today} />
              {upcomingEvents.length > 1 ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
                  {upcomingEvents.slice(1).map((evt) => <UpcomingEventCard key={evt.id} e={evt} today={today} />)}
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* 3. Kegiatan sebelumnya: daftar ringkas per tahun */}
        <section aria-labelledby="kegiatan-sebelumnya">
          <SectionHead id="kegiatan-sebelumnya" title="Kegiatan Sebelumnya" count={pastEvents.length} note="Terbaru di atas. Buka untuk melihat hasil lomba." />
          {pastEvents.length === 0 ? (
            <EmptyBox icon={<CheckCircle2 className="h-6 w-6" />} text="Belum ada riwayat kegiatan yang tercatat." />
          ) : (
            <PastEventList events={pastEvents} resultCount={resultCount} />
          )}
        </section>

      </div>
    </div>
  );
}

function SectionHead({ id, title, count, note }: { id: string; title: string; count: number; note: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-slate-200 pb-4 md:mb-8">
      <h2 id={id} className="text-2xl font-black tracking-tight text-slate-900 md:text-[34px]">
        {title} <span className="align-middle text-base font-bold text-slate-300 tabular-nums md:text-xl">{count}</span>
      </h2>
      <p className="text-[13px] text-slate-500">{note}</p>
    </div>
  );
}

function EmptyBox({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-6 md:px-8">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-400">{icon}</span>
      <p className="text-sm font-medium text-slate-500 md:text-[15px]">{text}</p>
    </div>
  );
}
