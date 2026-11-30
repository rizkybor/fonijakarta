import { Award, CircleDashed } from "lucide-react";

/** Pita status sertifikasi tenaga ahli (situs publik). */
export default function CertRibbon({ certified, compact = false }: { certified: boolean | null | undefined; compact?: boolean }) {
  const yes = certified !== false;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 rounded-l-md py-0.5 pl-1.5 pr-3 text-[10px] font-black uppercase tracking-wider [clip-path:polygon(0_0,100%_0,calc(100%-7px)_50%,100%_100%,0_100%)] ${yes ? "bg-gradient-to-r from-foni-orange to-amber-300 text-foni-navy" : "bg-slate-200 text-slate-600"}`}
      title={yes ? "Memiliki sertifikat" : "Belum memiliki sertifikat"}
    >
      {yes ? <Award className="h-3 w-3" /> : <CircleDashed className="h-3 w-3" />}
      {compact ? (yes ? "Bersertifikat" : "Tanpa sertifikat") : yes ? "Tersertifikasi" : "Belum tersertifikasi"}
    </span>
  );
}
