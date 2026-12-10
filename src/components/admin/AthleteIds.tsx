/** Baris kecil di bawah nama atlet: nomor FiDi dan IOF ID (masing-masing hanya bila ada). */
export default function AthleteIds({ fidi, iof, className = "" }: { fidi?: string | null; iof?: string | null; className?: string }) {
  if (!fidi && !iof) return null;
  return (
    <span className={`mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] leading-tight text-slate-500 ${className}`}>
      {fidi ? <span><span className="font-semibold text-slate-400">FiDi</span> <span className="font-mono tabular-nums text-slate-600">{fidi}</span></span> : null}
      {iof ? <span><span className="font-semibold text-slate-400">IOF</span> <span className="font-mono tabular-nums text-slate-600">{iof}</span></span> : null}
    </span>
  );
}
