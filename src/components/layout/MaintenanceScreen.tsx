import Image from "next/image";
import { Mail, AtSign, Clock } from "lucide-react";
import { formatUntil, type MaintenanceSettings } from "@/lib/maintenance";

/** Layar perbaikan untuk publik saat mode maintenance aktif. Kontur & lintasan sesuai kaidah (tidak bersilangan). */
export default function MaintenanceScreen({ settings }: { settings: MaintenanceSettings }) {
  const rings = Array.from({ length: 9 }, (_, i) => i);
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-foni-navy px-5 py-16 text-white">
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
        {rings.map((i) => (
          <ellipse key={i} cx="600" cy="420" rx={140 + i * 70} ry={90 + i * 48} fill="none" stroke="white" strokeOpacity={i % 4 === 3 ? 0.1 : 0.05} strokeWidth={i % 4 === 3 ? 2.4 : 1.4} />
        ))}
      </svg>

      <div className="relative w-full max-w-xl text-center">
        <div className="mx-auto mb-10 inline-flex rounded-2xl bg-white px-5 py-3 shadow-lg shadow-black/20">
          <div className="relative h-[52px] w-[122px] overflow-hidden">
            <Image src="/logo/logofonidki.png" alt="FONI Pengprov DKI Jakarta" width={520} height={140} priority className="h-full w-full object-cover object-center" />
          </div>
        </div>

        {/* Bendera kontrol orienteering */}
        <svg viewBox="0 0 24 24" className="mx-auto mb-6 h-12 w-12" aria-hidden>
          <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="#ffffff" />
          <path d="M21.5 2.5 V19 a2.5 2.5 0 0 1 -2.5 2.5 H2.5 Z" fill="#faae47" />
        </svg>

        <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.25em] text-foni-orange">Mode Perbaikan</p>
        <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl">{settings.title}</h1>
        <p className="mx-auto mt-5 max-w-lg whitespace-pre-line text-[15px] leading-relaxed text-white/75 sm:text-base">{settings.message}</p>

        {settings.until ? (
          <div className="mx-auto mt-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-[13.5px] text-white/85">
            <Clock className="h-4 w-4 text-foni-orange" /> Perkiraan selesai: <b className="font-semibold text-white">{formatUntil(settings.until)}</b>
          </div>
        ) : null}

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-[13.5px]">
          <a href="https://www.instagram.com/foni_jakarta/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-semibold hover:bg-white/20">
            <AtSign className="h-4 w-4" /> foni_jakarta (Instagram)
          </a>
          <a href="mailto:fonijakarta@gmail.com" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-semibold hover:bg-white/20">
            <Mail className="h-4 w-4" /> fonijakarta@gmail.com
          </a>
        </div>

        <p className="mt-12 text-[13px] font-extrabold italic text-white/60">Satu Peta, <span className="text-foni-orange">Seribu Sinergi</span></p>
      </div>
    </div>
  );
}
