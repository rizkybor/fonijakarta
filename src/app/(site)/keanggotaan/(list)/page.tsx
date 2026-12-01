import type { Metadata } from "next";
import { sectionMetadata } from "@/lib/pageMeta";
import { Users, Building2, ShieldCheck, MapPinned, Map, Navigation, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { fetchRegionSettings } from "@/lib/siteSettings";
import Directory, { type ClubItem, type SdmItem } from "@/components/keanggotaan/Directory";

export const metadata: Metadata = sectionMetadata("keanggotaan");

export const revalidate = 60;

type KlubRow = { id: string; name: string; region: string; registered: boolean; logo: string | null; athletes: { id: string }[] };
type SdmRow = { id: string; region: string; role: "mapper" | "planner" | "adviser"; name: string; phone: string; club: string; klub_id?: string | null; certified?: boolean };

export default async function KeanggotaanPage() {
  const [clubsRes, sdmRes, regionSettings] = await Promise.all([
    supabase.from("klub").select("id, name, region, registered, logo, athletes(id)").order("name"),
    supabase.from("sdm_tersertifikasi").select("id, region, role, name, phone, club, klub_id, certified").order("certified", { ascending: false }).order("name"),
    fetchRegionSettings(supabase),
  ]);
  // Cadangan bila kolom klub_id belum ada (migrasi 3000)
  const sdmData = sdmRes.error ? (await supabase.from("sdm_tersertifikasi").select("id, region, role, name, phone, club").order("name")).data : sdmRes.data;
  // Hanya wilayah yang diaktifkan pengurus di SISDAT (menu Wilayah di situs)
  const regions = regionSettings.keanggotaan;
  const shown = new Set(regions);
  // Fallback bila kolom logo belum ada (migrasi 1300 belum dijalankan).
  const clubsData = clubsRes.error
    ? (await supabase.from("klub").select("id, name, region, registered, athletes(id)").order("name")).data
    : clubsRes.data;
  const clubs: ClubItem[] = ((clubsData || []) as KlubRow[]).filter((k) => shown.has(k.region)).map((k) => ({ id: k.id, name: k.name, region: k.region, registered: k.registered, athletes: k.athletes?.length ?? 0, logo: k.logo ?? null }));
  const sdm: SdmItem[] = ((sdmData || []) as SdmRow[]).filter((s) => shown.has(s.region));
  const totals = {
    clubs: clubs.length,
    registered: clubs.filter((c) => c.registered).length,
    athletes: clubs.reduce((a, c) => a + c.athletes, 0),
    sdm: sdm.length,
    regions: new Set(clubs.map((c) => c.region)).size,
  };

  const LEGEND = (
    <>
      <div className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><p><span className="font-bold text-slate-900">Klub terdaftar</span><span className="block text-xs text-slate-500">Sudah tercatat resmi di FONI DKI dan berhak mengikuti kejuaraan resmi.</span></p></div>
      <div className="flex gap-3"><Map className="mt-0.5 h-4 w-4 shrink-0 text-foni-navy" /><p><span className="font-bold text-slate-900">Mapper</span><span className="block text-xs text-slate-500">Pembuat dan pemutakhir peta orienteering.</span></p></div>
      <div className="flex gap-3"><Navigation className="mt-0.5 h-4 w-4 shrink-0 text-foni-navy" /><p><span className="font-bold text-slate-900">Course Planner</span><span className="block text-xs text-slate-500">Perancang lintasan dan penempatan titik kontrol lomba.</span></p></div>
      <div className="flex gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foni-navy" /><p><span className="font-bold text-slate-900">Event Adviser</span><span className="block text-xs text-slate-500">Pengawas mutu teknis dan keadilan penyelenggaraan event.</span></p></div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-32">
      {/* Hero ringkas + angka */}
      <section className="border-b border-slate-100 bg-white pt-28 pb-6 md:pt-32 md:pb-12">
        <div className="mx-auto max-w-7xl px-5 md:px-6">
          <div className="mb-3 inline-flex items-center gap-3 md:mb-4">
            <span className="h-0.5 w-6 bg-foni-orange md:w-8" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 md:text-xs">Direktori keanggotaan</span>
          </div>
          <div className="grid grid-cols-1 gap-5 md:gap-8 lg:grid-cols-5 lg:items-end">
            <div className="lg:col-span-3">
              <h1 className="text-[28px] font-black leading-[1.08] tracking-tight text-slate-900 sm:text-4xl md:text-6xl md:tracking-tighter">
                Klub & Tenaga Ahli <span className="text-foni-navy">FONI DKI Jakarta</span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-500 md:mt-5 md:text-lg">
                Semua klub orienteering yang bernaung di bawah FONI Pengprov DKI Jakarta beserta tenaga ahli di tiap wilayah. Buka klub untuk melihat daftar atlet dan poin peringkatnya.
              </p>
            </div>
            <dl className="grid grid-cols-4 gap-2 sm:gap-3 lg:col-span-2 lg:grid-cols-2">
              {[
                { icon: Building2, label: "Klub", value: totals.clubs, sub: `${totals.registered} terdaftar resmi` },
                { icon: Users, label: "Atlet", value: totals.athletes, sub: "dari seluruh klub" },
                { icon: ShieldCheck, label: "Tenaga ahli", short: "Ahli", value: totals.sdm, sub: `${totals.sdm} terdaftar` },
                { icon: MapPinned, label: "Wilayah", value: totals.regions, sub: `dari ${regions.length} wilayah` },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-center sm:rounded-3xl sm:p-4 sm:text-left">
                  <s.icon className="mb-2 hidden h-4 w-4 text-foni-orange sm:block" />
                  <dd className="text-xl font-black leading-none tracking-tight text-slate-900 sm:text-3xl">{s.value}</dd>
                  <dt className="mt-1 truncate text-[9.5px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs sm:tracking-widest">{"short" in s && s.short ? <><span className="sm:hidden">{s.short}</span><span className="hidden sm:inline">{s.label}</span></> : s.label}</dt>
                  <p className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">{s.sub}</p>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Legenda istilah: terlipat di ponsel */}
      <section className="mx-auto max-w-7xl px-5 pt-5 md:px-6 md:pt-8">
        <details className="group rounded-2xl border border-foni-navy/10 bg-foni-navy/[0.03] text-sm md:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] font-bold text-slate-700 [&::-webkit-details-marker]:hidden">
            Arti istilah: klub terdaftar & tenaga ahli
            <span className="text-base leading-none text-slate-400 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
          </summary>
          <div className="grid grid-cols-1 gap-3 border-t border-foni-navy/10 px-4 py-3">
            {LEGEND}
          </div>
        </details>
        <div className="hidden grid-cols-4 gap-3 rounded-3xl border border-foni-navy/10 bg-foni-navy/[0.03] p-5 text-sm md:grid">
          {LEGEND}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-5 md:px-6 md:pt-8">
        {regions.length ? <Directory regions={regions} clubs={clubs} sdm={sdm} /> : <div className="rounded-4xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center text-slate-500">Belum ada data keanggotaan yang ditampilkan saat ini.</div>}
      </section>
    </div>
  );
}
