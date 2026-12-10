import Image from "next/image";
import { CalendarDays } from "lucide-react";

/** Thumbnail poster/gambar event (rasio 3:4). Tanpa gambar: ikon kalender. Klik membuka gambar penuh. */
export default function EventThumb({ src, alt, width = 44, className = "" }: { src?: string | null; alt: string; width?: number; className?: string }) {
  const style = { width, height: Math.round((width * 4) / 3) };
  if (!src) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-300 ${className}`} style={style} aria-hidden="true">
        <CalendarDays style={{ width: width * 0.42, height: width * 0.42 }} />
      </span>
    );
  }
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" title="Lihat poster" className={`relative inline-block shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100 shadow-sm transition-transform hover:-translate-y-px ${className}`} style={style}>
      <Image src={src} alt={alt} fill unoptimized sizes={`${width}px`} className="object-cover" />
    </a>
  );
}
