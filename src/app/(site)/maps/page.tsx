// src/app/maps/page.tsx
import type { Metadata } from "next";
import { sectionMetadata } from "@/lib/pageMeta";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import MapsBrowser from "@/components/maps/MapsBrowser";
import type { AppMap } from "@/components/maps/mapCard";
import { currentYearJakarta } from "@/lib/peta";
import { fetchRegionSettings } from "@/lib/siteSettings";
import { ORG_EMAIL } from "@/lib/site";

/** Tombol "Hubungi Kami" Bidang Pemetaan: email (bukan WhatsApp) dengan subjek & isi terisi. */
const PEMETAAN_MAILTO = `mailto:${ORG_EMAIL}?subject=${encodeURIComponent("Konsultasi pemetaan orienteering")}&body=${encodeURIComponent(
  ["Halo Bidang Pemetaan FONI DKI Jakarta,", "", "Saya ingin berkonsultasi tentang pembuatan/pembaruan peta orienteering.", "", "Nama:", "Instansi/sekolah/klub:", "Lokasi area yang akan dipetakan:", "Perkiraan luas area:", "Keperluan (latihan / lomba / sekolah / lainnya):", "Nomor yang bisa dihubungi:", "", "Terima kasih."].join("\n"),
)}`;

export const metadata: Metadata = sectionMetadata("maps");

export const revalidate = 60;

export default async function MapsPage() {
  const [{ data: mapsData }, regionSettings] = await Promise.all([
    supabase.from("galeripeta").select("*").order("created_at", { ascending: false }),
    fetchRegionSettings(supabase),
  ]);

  // Hanya wilayah yang diaktifkan pengurus di SISDAT (menu Wilayah di situs)
  const shown = new Set(regionSettings.maps);
  const allMaps = ((mapsData || []) as AppMap[]).filter((m) => shown.has(m.region));

  const regions = regionSettings.maps.filter((r) => allMaps.some((m) => m.region === r));

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      {/* 1. Hero Section */}
      <section className="relative pt-28 pb-10 md:pt-32 md:pb-24 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-5 md:px-6 relative z-10 text-center">
          <div className="inline-flex items-center justify-center gap-3 md:gap-4 mb-3 md:mb-6">
            <div className="w-6 md:w-8 h-0.5 bg-foni-navy"></div>
            <span className="text-[11px] md:text-sm font-bold text-slate-400 uppercase tracking-widest">
              Peta Wilayah
            </span>
            <div className="w-6 md:w-8 h-0.5 bg-foni-navy"></div>
          </div>

          <h1 className="text-[32px] sm:text-5xl md:text-7xl font-black text-slate-900 mb-3 md:mb-8 tracking-tight md:tracking-tighter leading-[1.1] max-w-4xl mx-auto">
            Galeri Peta <br />
            <span className="text-foni-navy">DKI Jakarta</span>
          </h1>

          <p className="text-sm md:text-xl text-slate-500 font-light max-w-2xl mx-auto leading-relaxed">
            Wilayah DKI Jakarta yang sudah dipetakan dengan menggunakan standar
            ISSprOM, ISOM, atau ISInOM.
          </p>
        </div>
      </section>

      <MapsBrowser maps={allMaps} regions={regions} currentYear={currentYearJakarta()} />

      {/* 4. CTA Section */}
      <section className="mt-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-foni-navy rounded-3xl p-10 md:p-16 flex flex-col md:flex-row items-center justify-between gap-10">
            <div className="max-w-2xl text-center md:text-left">
              <h2 className="text-3xl md:text-4xl font-black text-white mb-4 tracking-tight">
                Hubungi Bidang Pemetaan
              </h2>
              <p className="text-lg text-slate-300 font-light leading-relaxed">
                Tim Mapper dari FONI Pengprov DKI Jakarta siap membantu ataupun
                merekomendasikan instansi atau sekolah Anda menyediakan peta
                orienteering dengan menggunakan standar ISSPROM atau ISOM
                terupdate sebagai acuan penggunaan simbol simbol didalam peta.
              </p>
            </div>
            <a
              href={PEMETAAN_MAILTO}
              title={`Kirim email ke ${ORG_EMAIL}`}
              className="shrink-0 bg-white text-foni-navy px-8 py-4 rounded-xl font-bold text-sm tracking-widest uppercase hover:bg-slate-100 transition-colors flex items-center gap-3"
            >
              Hubungi Kami <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}