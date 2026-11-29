import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import LoginForm from "./LoginForm";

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
      <section className="relative overflow-hidden bg-foni-navy text-white lg:flex lg:w-[46%] lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[28px] border-foni-orange/15" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full border-[28px] border-white/[0.05]" />

        <div className="relative flex items-center gap-3 px-6 py-5 lg:px-10 lg:py-8">
          <Image src="/logo/logofonidkiwhite.png" alt="FONI DKI Jakarta" width={44} height={44} />
          <div className="leading-tight">
            <div className="font-display text-[15px] uppercase tracking-wide">SISDAT FONI DKI Jakarta</div>
            <div className="text-[11.5px] text-white/55">Sistem Data · Federasi Orienteering Nasional Indonesia</div>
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
            SISDAT (Sistem Data) FONI DKI Jakarta: pengelolaan berita, event, peta, klub, atlet, SDM tersertifikasi, pengajuan, laporan, dan kartu anggota FIDI untuk Pengurus Provinsi, Cabang, dan Klub.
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
