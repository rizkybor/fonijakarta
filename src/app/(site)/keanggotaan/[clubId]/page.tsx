import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { ArrowLeft, ShieldCheck, MapPin, Users, Trophy, Layers, Mars, Venus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { fetchActivePointSystems, pointsBySystem } from "@/lib/points";
import Roster, { type RosterAthlete } from "@/components/keanggotaan/Roster";
import Avatar from "@/components/Avatar";
import ShareLink from "@/components/keanggotaan/ShareLink";
import DefaultClubBanner from "@/components/keanggotaan/DefaultClubBanner";
import ClubProfile, { type ClubProfileData } from "@/components/keanggotaan/ClubProfile";
import ClubSdm, { type ClubSdmItem } from "@/components/keanggotaan/ClubSdm";
import { fetchRegionSettings } from "@/lib/siteSettings";
import { SITE_URL } from "@/lib/site";

type Athlete = { id: string; name: string; gender: string; class: string; photo?: string | null; iof_id?: string | null; athlete_points?: { system_id: string; points: number }[] };
type Club = ClubProfileData & { id: string; name: string; region: string; registered: boolean; logo?: string | null; banner?: string | null; athletes: Athlete[] };

export async function generateMetadata({ params }: { params: Promise<{ clubId: string }> }): Promise<Metadata> {
  const { clubId } = await params;
  const { data } = await supabase.from("klub").select("name, region, registered, logo, athletes(count)").eq("id", clubId).maybeSingle();
  const club = data as { name: string; region: string; registered: boolean; logo: string | null; athletes: { count: number }[] } | null;
  if (!club || !(await fetchRegionSettings(supabase)).keanggotaan.includes(club.region)) return { title: "Klub Tidak Ditemukan", robots: { index: false } };
  const count = club.athletes?.[0]?.count ?? 0;
  const title = `${club.name} · Klub Orienteering ${club.region}`;
  const description = `Profil ${club.name}, klub orienteering ${club.registered ? "terdaftar resmi" : "anggota"} wilayah ${club.region} dengan ${count} atlet. Direktori keanggotaan FONI DKI Jakarta (Federasi Orienteering Nasional Indonesia Pengprov DKI Jakarta).`;
  const url = `${SITE_URL}/keanggotaan/${clubId}`;
  return {
    title,                       // template root menambah " | FONI Pengprov DKI Jakarta"
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile", url, locale: "id_ID", siteName: "FONI Pengprov DKI Jakarta",
      title: `${title} | FONI DKI Jakarta`, description,
      // og:image diisi otomatis oleh opengraph-image.tsx (kartu logo klub, atau gambar bawaan situs bila klub belum punya logo)
    },
    twitter: { card: "summary_large_image", title: `${title} | FONI DKI Jakarta`, description },
  };
}

export const revalidate = 60;

export default async function ClubDetailPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  const [withPoints, systems, regionSettings, sdmRes] = await Promise.all([
    supabase.from("klub").select("*, athletes (*, athlete_points (system_id, points))").eq("id", clubId).maybeSingle(),
    fetchActivePointSystems(supabase),
    fetchRegionSettings(supabase),
    supabase.from("sdm_tersertifikasi").select("id, name, role, phone, region, photo, certified").eq("klub_id", clubId).order("role").order("name"),
  ]);
  // Kolom klub_id belum ada (migrasi 3000) → tanpa daftar SDM
  const clubSdm = (sdmRes.error ? ((await supabase.from("sdm_tersertifikasi").select("id, name, role, phone, region, photo").eq("klub_id", clubId).order("name")).data ?? []) : sdmRes.data ?? []) as ClubSdmItem[];
  const club = (withPoints.error ? (await supabase.from("klub").select("*, athletes (*)").eq("id", clubId).maybeSingle()).data : withPoints.data) as Club | null;
  // Wilayah disembunyikan pengurus (menu Wilayah di situs) → anggap tidak ditemukan
  if (!club || !regionSettings.keanggotaan.includes(club.region)) notFound();

  const athletes: RosterAthlete[] = (club.athletes || []).filter((a) => (a as { status?: string }).status !== "inactive").map((a) => ({ id: a.id, name: a.name, gender: a.gender, class: a.class, photo: a.photo ?? null, iof_id: a.iof_id ?? null, points: pointsBySystem(a.athlete_points) }));
  const male = athletes.filter((a) => a.gender === "L").length, female = athletes.filter((a) => a.gender === "P").length;
  const classes = Array.from(new Set(athletes.map((a) => a.class))).sort();
  const withAnyPoint = athletes.filter((a) => Object.values(a.points).some((v) => v > 0)).length;
  const best = systems.map((s) => {
    const top = athletes.filter((a) => (a.points[s.id] ?? 0) > 0).sort((a, b) => (b.points[s.id] ?? 0) - (a.points[s.id] ?? 0))[0];
    return top ? { system: s, athlete: top, value: top.points[s.id] } : null;
  }).filter(Boolean) as { system: (typeof systems)[number]; athlete: RosterAthlete; value: number }[];

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      <div className="relative mt-[5.75rem] h-44 w-full overflow-hidden bg-foni-navy md:mt-[9.25rem] md:h-64">
        {club.banner ? (
          <>
            <Image src={club.banner} alt={`Banner ${club.name}`} fill unoptimized priority sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 to-transparent" />
          </>
        ) : (
          <DefaultClubBanner region={club.region} />
        )}
        <div className="absolute inset-x-0 top-3 mx-auto max-w-6xl px-4 md:top-4 md:px-6">
          <Link href="/keanggotaan" className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-white backdrop-blur-md transition-colors hover:bg-black/45 md:gap-2 md:px-3.5 md:py-1.5 md:text-xs md:tracking-widest">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1 md:h-4 md:w-4" /> Semua klub
          </Link>
        </div>
      </div>
      <section className="border-b border-slate-100 bg-white pb-10 pt-6">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
              {club.logo ? (
                <div className="relative -mt-16 h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-white shadow-lg md:-mt-20 md:h-28 md:w-28">
                  <Image src={club.logo} alt={`Logo ${club.name}`} fill unoptimized sizes="112px" className="object-contain p-2" />
                </div>
              ) : (
                <div className="relative -mt-16 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-[linear-gradient(135deg,#ffffff_50%,#fff4e3_50%)] shadow-lg md:-mt-20 md:h-28 md:w-28" aria-hidden="true">
                  <span className="text-2xl font-black tracking-tight text-foni-navy md:text-4xl">{club.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
                </div>
              )}
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-600"><MapPin className="h-3 w-3" /> {club.region}</span>
                {club.registered ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Klub terdaftar resmi</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500">Belum terdaftar</span>
                )}
              </div>
              <h1 className="text-4xl font-black leading-[1.05] tracking-tighter text-slate-900 md:text-5xl">{club.name}</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-500 md:text-base">
                Klub orienteering anggota FONI Pengprov DKI Jakarta wilayah {club.region}. Data atlet dan poin diperbarui oleh pengurus klub melalui persetujuan pengurus cabang.
              </p>
            </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-4 md:items-end">
            <dl className="grid shrink-0 grid-cols-3 gap-2 md:gap-3">
              {[
                { icon: Users, label: "Atlet", value: athletes.length },
                { icon: Mars, label: "Putra", value: male },
                { icon: Venus, label: "Putri", value: female },
              ].map((s) => (
                <div key={s.label} className="min-w-[88px] rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                  <s.icon className="mx-auto mb-1 h-4 w-4 text-foni-orange" />
                  <dd className="text-2xl font-black leading-none text-slate-900">{s.value}</dd>
                  <dt className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">{s.label}</dt>
                </div>
              ))}
            </dl>
            <ShareLink url={`${SITE_URL}/keanggotaan/${club.id}`} title={`${club.name} · FONI DKI Jakarta`} text={`Profil klub ${club.name} (${club.region}) di direktori keanggotaan FONI DKI Jakarta`} />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pt-8">
        <ClubProfile club={club} />
        <ClubSdm items={clubSdm} />
        {athletes.length > 0 ? (
          <div className="mb-8 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><Layers className="h-3.5 w-3.5" /> Kelas yang diikuti</div>
              <div className="flex flex-wrap gap-1.5">{classes.map((c) => <span key={c} className="rounded-lg bg-foni-navy/5 px-2.5 py-1 text-xs font-bold tracking-wider text-foni-navy">{c}</span>)}</div>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><Trophy className="h-3.5 w-3.5" /> Atlet berpoin</div>
              <p className="text-3xl font-black leading-none text-slate-900">{withAnyPoint}<span className="ml-1 text-base font-bold text-slate-400">/ {athletes.length}</span></p>
              <p className="mt-1 text-xs text-slate-500">sudah memiliki poin peringkat</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><Trophy className="h-3.5 w-3.5 text-foni-orange" /> Poin tertinggi</div>
              {best.length ? (
                <ul className="space-y-1.5">{best.map((b) => <li key={b.system.id} className="flex items-center justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><Avatar src={b.athlete.photo} alt="" size={24} className="rounded-md" /><span className="truncate font-semibold text-slate-800">{b.athlete.name}</span></span><span className="shrink-0 font-mono text-xs text-slate-500">{b.system.name} <span className="font-bold text-slate-900">{b.value.toLocaleString("id-ID")}</span></span></li>)}</ul>
              ) : <p className="text-sm text-slate-400">Belum ada poin tercatat.</p>}
            </div>
          </div>
        ) : null}

        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-2xl font-black tracking-tight text-slate-900">Daftar atlet</h2>
          <span className="h-0.5 flex-1 bg-slate-200" />
        </div>
        <Roster athletes={athletes} systems={systems} />
      </section>
    </div>
  );
}
