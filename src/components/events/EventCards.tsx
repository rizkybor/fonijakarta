import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, MapPin, User2, FileText } from "lucide-react";

/** Bentuk event minimal yang dipakai kartu di halaman /events. */
export type CardEvent = {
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
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const parts = (iso: string | null) => {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d, mon: MONTHS[m - 1] };
};
const dayDiff = (a: string, b: string) => Math.round((Date.UTC(...(a.split("-").map(Number) as [number, number, number])) - Date.UTC(...(b.split("-").map(Number) as [number, number, number]))) / 86_400_000);

/** Label hitung mundur: "Hari ini", "Besok", "6 hari lagi", "Sedang berlangsung". */
function countdown(e: CardEvent, today: string) {
  if (!e.starts_at) return null;
  const n = dayDiff(e.starts_at, today);
  if (n <= 0 && (e.ends_at ?? e.starts_at) >= today) return n === 0 && !e.ends_at ? "Hari ini" : "Sedang berlangsung";
  if (n === 1) return "Besok";
  if (n > 1 && n <= 60) return `${n} hari lagi`;
  return null;
}

function statusChip(status: string) {
  if (status === "registration_open") return { label: "Pendaftaran dibuka", cls: "bg-foni-orange text-foni-navy", dot: "bg-foni-navy" };
  if (status === "ongoing") return { label: "Berlangsung", cls: "bg-emerald-600 text-white", dot: "bg-white" };
  return { label: "Segera", cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" };
}

function Chip({ status }: { status: string }) {
  const c = statusChip(status);
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${c.cls}`}><span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />{c.label}</span>;
}

/** Tile tanggal: hari besar + bulan; rentang → "13–14" (bulan "JAN–FEB" bila lintas bulan). */
function DateTile({ e, className = "" }: { e: CardEvent; className?: string }) {
  const s = parts(e.starts_at), t = parts(e.ends_at);
  if (!s) return null;
  const sameMonth = t && t.m === s.m && t.y === s.y;
  const day = t && (t.d !== s.d || !sameMonth) ? `${s.d}–${t.d}` : `${s.d}`;
  return (
    <div className={`flex min-w-16 flex-col items-center rounded-xl bg-white px-3 py-2 text-center border border-slate-200 ${className}`}>
      <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-foni-orange">{s.mon}{t && !sameMonth ? `–${t.mon}` : ""}</span>
      <span className="text-2xl font-black leading-none tracking-tight text-slate-900 tabular-nums">{day}</span>
      <span className="mt-0.5 text-[10.5px] font-semibold text-slate-400 tabular-nums">{s.y}</span>
    </div>
  );
}

function Cover({ e, sizes, className = "" }: { e: CardEvent; sizes: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      {e.image ? (
        <>
          {/* Latar blur dari gambar yang sama agar poster (mendatar/tegak) tampil utuh tanpa terpotong */}
          <Image src={e.image} alt="" aria-hidden fill sizes="64px" className="scale-125 object-cover opacity-70 blur-2xl" />
          <Image src={e.image} alt={e.title} fill sizes={sizes} className="object-contain transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,#fff,#eef0f6)]">
          <Image src="/logo/logofonidki.png" alt="" width={160} height={160} className="h-24 w-auto opacity-80 md:h-28" />
        </div>
      )}
    </div>
  );
}

function Meta({ e }: { e: CardEvent }) {
  return (
    <ul className="space-y-1.5 text-[13.5px] text-slate-600">
      <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span className="line-clamp-1">{e.location || "Lokasi menyusul"}</span></li>
      {e.organizer ? <li className="flex items-start gap-2"><User2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span className="line-clamp-1">{e.organizer}</span></li> : null}
    </ul>
  );
}

function Eyebrow({ e }: { e: CardEvent }) {
  return (
    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
      <span className={e.category === "Workshop" ? "text-amber-600" : "text-foni-navy"}>{e.category || "Event"}</span>
      {e.type ? <> · {e.type}</> : null}
    </p>
  );
}

/** Tombol aksi; z-10 agar bisa diklik di atas tautan kartu (stretched link). */
function Action({ e, big = false }: { e: CardEvent; big?: boolean }) {
  const pad = big ? "px-5 py-3 text-sm" : "px-4 py-2.5 text-[13px]";
  if (e.status === "registration_open" && e.registration_link)
    return (
      <a href={e.registration_link} target="_blank" rel="noopener noreferrer"
        className={`relative z-10 inline-flex items-center gap-1.5 rounded-full bg-foni-navy font-bold text-white transition-colors hover:bg-slate-800 ${pad}`}>
        Daftar sekarang <ArrowUpRight className="h-4 w-4" />
      </a>
    );
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold text-foni-navy ${big ? "text-sm" : "text-[13px]"}`}>
      Lihat detail <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
    </span>
  );
}

const cardShell = "group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white transition-[border-color,box-shadow] duration-300 hover:border-slate-300 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)]";

/** Kartu sorotan untuk event terdekat: mendatar di desktop. */
export function FeaturedEventCard({ e, today }: { e: CardEvent; today: string }) {
  const cd = countdown(e, today);
  return (
    <article className={`${cardShell} grid md:grid-cols-[1.15fr_1fr]`}>
      <div className="relative">
        <Cover e={e} sizes="(min-width: 768px) 55vw, 100vw" className="aspect-video md:aspect-auto md:h-full md:min-h-80" />
      </div>
      <div className="flex flex-col gap-5 p-6 md:p-9">
        <div className="flex items-start justify-between gap-4">
          <DateTile e={e} />
          <div className="flex flex-col items-end gap-1.5">
            <Chip status={e.status} />
            {cd ? <span className="text-[12px] font-semibold text-slate-400">{cd}</span> : null}
          </div>
        </div>
        <div className="space-y-2">
          <Eyebrow e={e} />
          <h3 className="text-2xl font-black leading-tight tracking-tight text-slate-900 md:text-[32px]">
            <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{e.title}</Link>
          </h3>
        </div>
        <Meta e={e} />
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-5"><Action e={e} big /></div>
      </div>
    </article>
  );
}

/** Kartu event mendatang (grid). */
export function UpcomingEventCard({ e, today }: { e: CardEvent; today: string }) {
  const cd = countdown(e, today);
  return (
    <article className={`${cardShell} flex flex-col`}>
      <div className="relative">
        <Cover e={e} sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="aspect-video" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 md:p-6">
        <div className="mb-1 flex items-start justify-between gap-3">
          <DateTile e={e} />
          <Chip status={e.status} />
        </div>
        <Eyebrow e={e} />
        <h3 className="text-lg font-extrabold leading-snug tracking-tight text-slate-900 line-clamp-2 md:text-xl">
          <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{e.title}</Link>
        </h3>
        <Meta e={e} />
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <Action e={e} />
          {cd ? <span className="text-[12px] font-semibold text-slate-400">{cd}</span> : null}
        </div>
      </div>
    </article>
  );
}

/** Daftar kegiatan sebelumnya, dikelompokkan per tahun. */
export function PastEventList({ events, resultCount }: { events: CardEvent[]; resultCount: Map<string, number> }) {
  const groups = new Map<string, CardEvent[]>();
  for (const e of events) {
    const y = e.starts_at?.slice(0, 4) ?? "Lainnya";
    groups.set(y, [...(groups.get(y) ?? []), e]);
  }
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
      {[...groups].map(([year, list]) => (
        <section key={year} aria-label={`Kegiatan ${year}`}>
          <h3 className="sticky top-0 border-b border-slate-100 bg-slate-50/90 px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.14em] text-slate-400 backdrop-blur md:px-8">{year}</h3>
          <ul className="divide-y divide-slate-100">
            {list.map((e) => {
              const s = parts(e.starts_at), n = resultCount.get(e.id) ?? 0;
              return (
                <li key={e.id}>
                  <Link href={`/events/${e.id}`} className="group grid grid-cols-[3.25rem_1fr_auto] items-center gap-4 px-5 py-4 transition-colors hover:bg-slate-50 md:grid-cols-[4rem_1fr_auto] md:gap-6 md:px-8 md:py-5">
                    <div className="text-center">
                      {s ? (<><span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.mon}</span><span className="block text-xl font-black leading-tight text-slate-700 tabular-nums md:text-2xl">{s.d}</span></>) : <span className="text-xs text-slate-300">–</span>}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-slate-900 group-hover:text-foni-navy md:text-base">{e.title}</p>
                      <p className="mt-0.5 truncate text-[13px] text-slate-500">
                        <span className={e.category === "Workshop" ? "text-amber-700" : "text-foni-navy"}>{e.category || "Event"}</span>
                        {e.type ? ` · ${e.type}` : ""}{e.location ? ` · ${e.location}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {n ? <span className="items-center gap-1 rounded-full bg-foni-orange/15 px-2.5 py-1 text-[11.5px] font-bold text-foni-navy inline-flex"><FileText className="h-3.5 w-3.5" /> Hasil</span> : null}
                      <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-foni-navy" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
