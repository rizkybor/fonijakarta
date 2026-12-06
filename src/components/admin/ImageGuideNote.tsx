import { Info } from "lucide-react";
import { IMAGE_GUIDES, type GuideKind } from "@/lib/imageGuides";

/** Panel lipat "Panduan …": ukuran ideal, minimal, format, dan tips sesuai cara gambar tampil di situs. */
export default function ImageGuideNote({ kind, open = false, className = "" }: { kind: GuideKind; open?: boolean; className?: string }) {
  const g = IMAGE_GUIDES[kind];
  const min = g.min ? `${g.min[0]} × ${g.min[1]} px` : g.minLong ? `Sisi terpanjang ${g.minLong} px` : null;
  return (
    <details className={`group rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-[12px] text-slate-600 ${className}`} open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-slate-700">
        <Info className="h-3.5 w-3.5 text-foni-navy" /> Panduan {g.title.toLowerCase()}
        <span className="ml-auto text-[11px] font-normal text-slate-400 group-open:hidden">{g.ideal}</span>
      </summary>
      <dl className="mt-1.5 space-y-1">
        <div><dt className="text-[11px] uppercase tracking-wide text-slate-400">Ukuran ideal</dt><dd className="font-semibold text-slate-700">{g.ideal}</dd></div>
        {min ? <div><dt className="text-[11px] uppercase tracking-wide text-slate-400">Minimal</dt><dd>{min}</dd></div> : null}
        <div><dt className="text-[11px] uppercase tracking-wide text-slate-400">Format</dt><dd>{g.format}</dd></div>
      </dl>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-4">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>
    </details>
  );
}
