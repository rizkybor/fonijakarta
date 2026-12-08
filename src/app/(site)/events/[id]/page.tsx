import { notFound } from "next/navigation";
import { Calendar, MapPin, Flag, User2Icon, ArrowLeft, MessageCircle, Info, Ticket } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import EventImageModal from "./EventImageModal";
import ShareButtons from "./ShareButtons";
import EventResultsSection from "./EventResultsSection";
import EventStandings, { type Standing } from "./EventStandings";
import EventDescription from "./EventDescription";
import type { EventResult } from "@/lib/validations/results";
import { whatsappHref, type EventContact } from "@/lib/validations/events";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
import { ogImageUrl } from "@/lib/ogImage";
import { formatIndoRange } from "@/lib/dates";
import { publicClosed } from "./daftar/closed";

export const revalidate = 60;

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/** "Minggu, 13 Desember 2026" (satu hari) atau teks rentang biasa. */
function shareDate(startsAt: string | null, endsAt: string | null, fallback: string | null) {
  if (!startsAt) return fallback;
  const text = formatIndoRange(startsAt, endsAt);
  if (endsAt && endsAt !== startsAt) return text;
  const [y, m, d] = startsAt.split("-").map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${text}`;
}
/** Lokasi ringkas: bagian sebelum " - " atau dua bagian pertama alamat. */
const shortPlace = (loc: string | null) => (loc ? (loc.includes(" - ") ? loc.split(" - ")[0] : loc.split(",").slice(0, 2).join(",")).trim() : null);
/** Kalimat pembuka deskripsi: tanpa emoji, judul kapital, sapaan "Yth.", tagar, dan baris daftar. */
function leadText(desc: string | null | undefined) {
  if (!desc) return null;
  const clean = (l: string) => l.replace(/[\p{Extended_Pictographic}\uFE0F\u20E3]/gu, "").replace(/\s+/g, " ").trim();
  for (const para of desc.replace(/\r\n/g, "\n").split(/\n\s*\n/)) {
    const line = clean(para.split("\n").filter((l) => !/^\s*[-•*]\s/.test(l)).join(" "));
    const letters = line.replace(/[^\p{L}]/gu, "");
    if (line.length < 40 || /^(yth|kepada|halo|hai|salam)\b/i.test(line) || line.startsWith("#") || (letters && letters === letters.toUpperCase())) continue;
    return line;
  }
  return null;
}
const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : t);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { data: evt } = /^[0-9a-f-]{36}$/i.test(id) ? await supabase.from("events").select("*").eq("id", id).maybeSingle() : { data: null };
  if (!evt) return { title: "Event Tidak Ditemukan", robots: { index: false } };
  const e = evt as { title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null; category: string | null; type: string | null; status: string | null; image: string | null; description?: string | null };
  // Baris fakta: status pendaftaran · tanggal · tempat · tipe, lalu kalimat pembuka deskripsi (±200 karakter total).
  const facts = [
    e.status === "registration_open" ? "Pendaftaran dibuka" : e.status === "ongoing" ? "Sedang berlangsung" : null,
    shareDate(e.starts_at, e.ends_at, e.date),
    shortPlace(e.location),
    e.type,
  ].filter(Boolean).join(" · ");
  const lead = leadText(e.description) ?? `${e.category === "Workshop" ? "Workshop" : "Event orienteering"} FONI Pengprov DKI Jakarta. Info lengkap, pendaftaran, dan hasil lomba.`;
  const description = clip(`${facts}. ${lead}`, 200);
  const url = `${SITE_URL}/events/${id}`;
  const image = ogImageUrl(e.image) ?? `${SITE_URL}/logo/LOGO_FONI_DKI.jpg`;
  const shareTitle = `${e.title} | FONI DKI Jakarta`;
  return {
    title: e.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, locale: "id_ID", siteName: "FONI Pengprov DKI Jakarta", title: shareTitle, description, images: [{ url: image, width: 1200, height: 630, alt: e.title }] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [image] },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [{ data: evt, error }, resultsRes, standingsRes] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).single(),
    supabase.from("event_results").select("*").eq("event_id", id).order("sort_order").order("created_at"),
    supabase.rpc("event_results_public", { p_event_id: id }),
  ]);
  // RPC belum ada (migrasi 6000) atau hasil belum terbit → tanpa tabel hasil.
  const standings = (standingsRes.error ? [] : standingsRes.data ?? []) as Standing[];

  if (error || !evt) {
    notFound();
  }
  // Tabel belum ada (migrasi 2800) → anggap belum ada hasil
  const contacts = (Array.isArray(evt.contacts) ? (evt.contacts as EventContact[]) : []).filter((c) => c?.value);
  const results = ((resultsRes.error ? [] : resultsRes.data ?? []) as EventResult[]).map((r) => ({ ...r, url: supabase.storage.from("hasil").getPublicUrl(r.path).data.publicUrl }));

  return (
    <div className="pt-42 pb-24 min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-6">
        <div className="flex items-center justify-between flex-wrap gap-4 mb-8">
          <Link
            href="/events"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-foni-navy"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke Jadwal
          </Link>

          <ShareButtons title={evt.title} />
        </div>

        <div className="bg-white rounded-4xl overflow-hidden border border-slate-200 shadow-sm">
          <EventImageModal
            src={evt.image || "/logo/logofonidki.png"}
            alt={evt.title}
          />

          <div className="p-8 md:p-12">
            <div className="flex items-center gap-3 text-foni-orange font-bold text-xs uppercase tracking-widest mb-4">
              <Calendar className="w-4 h-4" />
              {evt.date}
            </div>

            {evt.status === "upcoming" && (
            <div className="inline-flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-full text-xs font-bold text-slate-500 mb-4">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                Coming Soon
            </div>
            )}

            <h1 className="text-3xl md:text-5xl font-black text-slate-900 mb-8 tracking-tight">
              {evt.title}
            </h1>

            <div className="flex flex-wrap gap-4 mb-8">
              <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 text-sm font-medium text-slate-600">
                <MapPin className="w-4 h-4 text-slate-400" /> {evt.location}
              </div>
              <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 text-sm font-medium text-slate-600">
                <Flag className="w-4 h-4 text-slate-400" /> {evt.type}
              </div>
              {evt.organizer && (
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 text-sm font-medium text-slate-600">
                  <User2Icon className="w-4 h-4 text-slate-400" /> {evt.organizer}
                </div>
              )}
              {evt.is_paid && evt.fee_amount ? (
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 text-sm font-medium text-slate-600">
                  <Ticket className="w-4 h-4 text-slate-400" /> Biaya Rp{Number(evt.fee_amount).toLocaleString("id-ID")}
                </div>
              ) : null}
            </div>

            {typeof evt.description === "string" && evt.description.trim() ? <EventDescription text={evt.description} /> : null}

            {contacts.length ? (
              <div className="mb-8 rounded-2xl border border-slate-100 bg-slate-50 p-5">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500"><Info className="h-4 w-4 text-foni-orange" /> Kontak informasi</p>
                <ul className="flex flex-wrap gap-3">
                  {contacts.map((c, i) => {
                    const wa = whatsappHref(c.value);
                    const inner = (<><span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">{c.label}</span><span className="block text-sm font-bold text-slate-800">{c.value}</span></>);
                    return (
                      <li key={i}>
                        {wa ? (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 transition-colors hover:border-emerald-300 hover:bg-emerald-50">
                            <MessageCircle className="h-5 w-5 shrink-0 text-emerald-600" /><span>{inner}</span>
                          </a>
                        ) : (
                          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5">{inner}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {!publicClosed(evt) ? (
              <div className="mb-6 flex flex-col items-center gap-4 rounded-2xl border border-foni-orange/40 bg-foni-orange/[0.08] p-6 sm:flex-row">
                <div className="flex-1 text-center sm:text-left">
                  <p className="font-bold text-slate-900">Pendaftaran dibuka untuk umum</p>
                  <p className="text-sm text-slate-500">{evt.registration_deadline ? `Batas pendaftaran ${formatIndoRange(evt.registration_deadline)}. ` : ""}Isi formulir online; panitia akan mengonfirmasi pendaftaran Anda.</p>
                </div>
                <Link href={`/events/${evt.id}/daftar`} className="inline-flex items-center gap-2 rounded-xl bg-foni-navy px-8 py-4 text-sm font-bold text-white transition-colors hover:bg-slate-800">Isi formulir pendaftaran</Link>
              </div>
            ) : evt.status === "registration_open" && evt.registration_mode !== "umum" && !evt.registration_link ? (
              <p className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">Pendaftaran dibuka untuk atlet klub anggota FONI DKI Jakarta dan dilakukan oleh Pengurus Klub masing-masing.</p>
            ) : null}
            {evt.status === "registration_open" && evt.registration_link && (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
                {evt.registration_image && (
                  <div className="relative w-32 h-32 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <Image
                      src={evt.registration_image}
                      alt="QR Registrasi"
                      fill
                      className="object-contain p-2"
                    />
                  </div>
                )}
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-sm text-slate-500 mb-3">
                    Scan QR atau klik tombol di bawah untuk mendaftar
                  </p>
                  <a
                    href={evt.registration_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-foni-navy text-white px-8 py-4 rounded-xl font-bold text-sm hover:bg-slate-800 transition-colors"
                  >
                    Daftar Sekarang
                  </a>
                </div>
              </div>
            )}
            {standings.length ? (
              <a href="#klasemen" className="mt-6 mr-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-foni-navy px-6 py-3 text-sm font-bold text-white transition-transform hover:-translate-y-0.5">
                Lihat hasil per kelas
              </a>
            ) : null}
            {results.length ? (
              <a href="#hasil" className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-foni-orange px-6 py-3 text-sm font-bold text-foni-navy transition-transform hover:-translate-y-0.5">
                Lihat hasil lomba ({results.length})
              </a>
            ) : null}
          </div>
        </div>

        <EventStandings rows={standings} />
        <EventResultsSection results={results} />
      </div>
    </div>
  );
}