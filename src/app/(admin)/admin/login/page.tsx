import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import LoginForm from "./LoginForm";
import TopoPattern from "@/components/TopoPattern";

export const metadata: Metadata = { title: "Masuk SISDAT" };

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Akun ini belum terdaftar sebagai admin. Minta superadmin menetapkan peran lewat menu Akun, lalu masuk kembali.",
};

/** Bendera kontrol orienteering: kotak dibagi diagonal putih/oranye. */
function ControlFlag({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-[3px] ${className}`}
      style={{ width: size, height: size, background: "linear-gradient(135deg, #ffffff 50%, #faae47 50%)" }}
    />
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const year = new Date().getFullYear();

  return (
    <div className="admin-root flex min-h-screen flex-1 flex-col lg:flex-row">
      {/* Panel kiri: identitas FONI */}
      {/* Latar sama dengan panel sidebar SISDAT: gradasi navy, kontur topografi, cahaya oranye */}
      <section className="relative overflow-hidden bg-[radial-gradient(140%_70%_at_0%_0%,#1c1c8c_0%,#0b0b62_45%,#06063f_100%)] text-white lg:flex lg:w-[46%] lg:flex-col lg:justify-between">
        <TopoPattern
          className="pointer-events-none absolute inset-0 h-full w-full"
          width={640} height={960}
          peaks={[{ x: 560, y: 160, r: 300, rings: 13, seed: 2.2 }, { x: 70, y: 860, r: 330, rings: 14, seed: 5.1 }, { x: 330, y: 520, r: 120, rings: 6, seed: 3.6 }]}
          opacity={0.08}
        />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-foni-orange/[0.12] blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#05052f] to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-px bg-gradient-to-b from-white/0 via-white/15 to-white/0 lg:block" />

        <div className="relative flex items-center gap-4 px-6 py-5 lg:gap-5 lg:px-10 lg:py-9">
          {/* PNG persegi berpadding: dipangkas ke area logo (rasio ±2.3:1) agar tampil besar */}
          <div className="relative h-12 w-28 shrink-0 overflow-hidden lg:h-16 lg:w-36">
            <Image src="/logo/logofonidkiwhite.png" alt="FONI DKI Jakarta" fill sizes="144px" priority className="object-cover" />
          </div>
          <div className="border-l border-white/15 pl-4 leading-tight lg:pl-5">
            <div className="font-display text-[15px] uppercase tracking-wide lg:text-[17px]">SISDAT FONI DKI Jakarta</div>
            <div className="mt-0.5 text-[11.5px] text-white/55 lg:text-[12.5px]">Sistem Data · Federasi Orienteering Nasional Indonesia wilayah DKI Jakarta</div>
          </div>
        </div>

        <div className="relative hidden px-10 pb-10 lg:block">
          <div className="mb-5 flex items-center gap-2">
            <ControlFlag size={22} />
            <ControlFlag size={22} className="opacity-70" />
            <ControlFlag size={22} className="opacity-40" />
          </div>
          <h2 className="font-display text-[34px] uppercase leading-[1.05]">
            Satu peta,<br />
            <span className="text-foni-orange">seribu sinergi.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-white/65">
            SISDAT (Sistem Data) FONI DKI Jakarta: pengelolaan berita, event, peta, klub, atlet, tenaga ahli, pengajuan, laporan, dan kartu anggota FIDI untuk Pengurus Provinsi, Cabang, dan Klub.
          </p>
        </div>

        <div className="relative hidden items-center justify-between px-10 pb-6 text-[11.5px] text-white/40 lg:flex">
          <span>© {year} FONI Pengprov DKI Jakarta</span>
          <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="hover:text-white/80">Develope by JCD</a>
        </div>
      </section>

      {/* Panel kanan: form */}
      <section className="flex flex-1 items-center justify-center bg-white px-6 py-10 lg:px-12">
        <div className="w-full max-w-[360px]">
          <div className="mb-6 flex items-center gap-2.5">
            <ControlFlag size={18} className="ring-1 ring-slate-200" />
            <h1 className="font-display text-[20px] uppercase text-foni-navy">Masuk SISDAT</h1>
          </div>
          <p className="mb-6 text-[13px] text-slate-500">Gunakan email dan kata sandi yang diberikan pengurus. Lupa sandi? Hubungi superadmin.</p>

          <LoginForm next={next} initialError={error ? ERROR_MESSAGES[error] : undefined} />

          <div className="mt-8 flex items-center justify-between text-[12.5px] text-slate-400">
            <Link href="/" className="inline-flex items-center gap-1.5 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Kembali ke situs</Link>
            <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="hover:text-foni-navy lg:hidden">JCD</a>
          </div>
        </div>
      </section>
    </div>
  );
}
