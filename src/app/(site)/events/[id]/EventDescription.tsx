import { Fragment, type ReactNode } from "react";
import { AlignLeft } from "lucide-react";
import { whatsappHref } from "@/lib/validations/events";

/** URL (http/https/www) atau nomor HP Indonesia (0812-…, +62 812-…). */
const TOKEN_RE = /(https?:\/\/[^\s)]+|www\.[^\s)]+|(?:\+62|62|0)[\s-]?8\d{1,3}(?:[\s-]?\d{2,4}){2,3})/g;

/** Teks biasa → URL menjadi tautan, nomor HP menjadi tautan WhatsApp. */
function linkify(text: string): ReactNode[] {
  return text.split(TOKEN_RE).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const wa = whatsappHref(part);
    if (wa) return <a key={i} href={wa} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:decoration-emerald-600">{part}</a>;
    const trail = part.match(/[.,;:!?]+$/)?.[0] ?? "";
    const url = trail ? part.slice(0, -trail.length) : part;
    if (!/^(https?:\/\/|www\.)/.test(url)) return <Fragment key={i}>{part}</Fragment>;
    return (
      <Fragment key={i}>
        <a href={url.startsWith("www.") ? `https://${url}` : url} target="_blank" rel="noopener noreferrer nofollow"
          className="font-semibold text-foni-navy underline decoration-foni-orange/60 underline-offset-2 hover:decoration-foni-orange break-all">{url}</a>
        {trail}
      </Fragment>
    );
  });
}

/** Blok dipisah baris kosong; baris berawalan "- ", "• ", atau "* " menjadi daftar; baris lain tetap berganti baris. */
function blocks(text: string) {
  return text.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/).map((b) => {
    const lines = b.split("\n").map((l) => l.trimEnd()).filter(Boolean);
    const words = lines.join(" ").split(/\s+/).filter(Boolean);
    if (words.length && words.every((w) => /^#[\p{L}\p{N}_]+$/u.test(w))) return { lead: [] as string[], items: [] as string[], tags: words };
    const isItem = (l: string) => /^\s*[-•*]\s+/.test(l);
    const firstItem = lines.findIndex(isItem);
    if (firstItem === -1) return { lead: lines, items: [] as string[], tags: [] as string[] };
    return {
      lead: lines.slice(0, firstItem),
      items: lines.slice(firstItem).map((l) => l.replace(/^\s*[-•*]\s+/, "")),
      tags: [] as string[],
    };
  });
}

/** Satu baris yang hampir seluruh hurufnya kapital (mis. "PRA SELEKSI I – ROAD TO FORNAS") ditampilkan tebal sebagai judul. */
function isHeading(lines: string[]) {
  if (lines.length !== 1) return false;
  const letters = lines[0].replace(/[^\p{L}]/gu, "");
  return letters.length >= 6 && letters.length <= 80 && letters === letters.toUpperCase();
}

export default function EventDescription({ text }: { text: string }) {
  return (
    <section className="mb-10 border-t border-slate-100 pt-8" aria-labelledby="tentang-event">
      <h2 id="tentang-event" className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
        <AlignLeft className="h-4 w-4 text-foni-orange" /> Tentang event
      </h2>
      <div className="max-w-prose space-y-4 text-[15.5px] leading-relaxed text-slate-600 md:text-base">
        {blocks(text).map((b, i) => (
          <div key={i} className="space-y-2">
            {b.lead.length ? (
              <p className={isHeading(b.lead) ? "font-extrabold tracking-tight text-slate-900" : undefined}>{b.lead.map((l, k) => <Fragment key={k}>{k ? <br /> : null}{linkify(l)}</Fragment>)}</p>
            ) : null}
            {b.items.length ? (
              <ul className="space-y-1 pl-1">
                {b.items.map((it, k) => (
                  <li key={k} className="flex gap-2.5">
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foni-orange" aria-hidden />
                    <span>{linkify(it)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {b.tags.length ? (
              <p className="flex flex-wrap gap-1.5 pt-1">{b.tags.map((t) => <span key={t} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">{t}</span>)}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
