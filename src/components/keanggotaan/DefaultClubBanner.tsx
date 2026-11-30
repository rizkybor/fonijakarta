import Image from "next/image";

/**
 * Banner bawaan untuk klub yang belum mengunggah banner.
 * Navy FONI dengan garis kontur peta samar, sapuan diagonal bendera kontrol oranye,
 * dan logo FONI DKI Jakarta di sisi kanan (sisi kiri bawah dibiarkan kosong untuk logo klub).
 */
export default function DefaultClubBanner({ region }: { region: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(120deg,#06063f_0%,#080859_45%,#0c0c6e_100%)]" aria-hidden="true">
      {/* Garis kontur peta orienteering */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.10]" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="#ffffff" strokeWidth="1.2">
          {Array.from({ length: 9 }, (_, i) => (
            <path key={`a${i}`} d={`M -40 ${40 + i * 26} C 160 ${10 + i * 26}, 300 ${90 + i * 22}, 480 ${50 + i * 26} S 820 ${i * 24}, 1000 ${60 + i * 24} S 1180 ${110 + i * 18}, 1260 ${70 + i * 24}`} />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <ellipse key={`e${i}`} cx="920" cy="70" rx={40 + i * 34} ry={22 + i * 20} transform="rotate(-12 920 70)" />
          ))}
        </g>
      </svg>
      {/* Sapuan diagonal bendera kontrol */}
      <div className="absolute inset-0 bg-[linear-gradient(112deg,transparent_58%,rgba(250,174,71,0.16)_58.2%,rgba(250,174,71,0.05)_100%)]" />
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/[0.06] blur-3xl" />

      {/* Rute lintasan: titik start (segitiga), kontrol (lingkaran), finish (dua lingkaran) */}
      <svg className="absolute right-[34%] top-6 hidden h-32 w-72 opacity-40 md:block" viewBox="0 0 288 128">
        <g fill="none" stroke="#faae47" strokeWidth="2">
          <path d="M 18 104 L 34 78 L 50 104 Z" />
          <line x1="44" y1="88" x2="114" y2="44" strokeDasharray="5 5" />
          <circle cx="126" cy="38" r="12" />
          <line x1="138" y1="42" x2="206" y2="78" strokeDasharray="5 5" />
          <circle cx="220" cy="84" r="12" />
          <circle cx="220" cy="84" r="17" />
        </g>
      </svg>

      {/* Identitas FONI DKI Jakarta */}
      <div className="absolute inset-y-0 right-6 flex items-center md:right-12">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="relative h-12 w-14 shrink-0 md:h-20 md:w-24">
            <Image src="/logo/logofonidkiwhite.png" alt="" fill sizes="96px" className="object-contain" />
          </div>
          <div className="leading-tight text-white">
            <div className="text-sm font-black uppercase tracking-wide md:text-lg">FONI DKI Jakarta</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/60 md:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-foni-orange" /> Klub orienteering · {region}
            </div>
          </div>
        </div>
      </div>

      {/* Bendera kontrol kecil (oranye/putih) */}
      <div className="absolute bottom-4 right-6 h-5 w-5 overflow-hidden rounded-[3px] bg-white shadow md:right-12">
        <div className="h-full w-full bg-[linear-gradient(135deg,#ffffff_50%,#faae47_50%)]" />
      </div>
    </div>
  );
}
