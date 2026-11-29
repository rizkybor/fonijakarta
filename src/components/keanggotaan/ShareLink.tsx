"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, MessageCircle, Share2 } from "lucide-react";

/**
 * Bagikan tautan halaman: Web Share API bila tersedia (ponsel), WhatsApp, dan salin tautan.
 * `url` dipakai sebagai cadangan sebelum JS menentukan alamat halaman sebenarnya.
 */
export default function ShareLink({ url, title, text }: { url: string; title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  // Alamat halaman & dukungan Web Share dibaca dari browser tanpa setState di effect (server: nilai cadangan).
  const noop = () => () => {};
  const href = useSyncExternalStore(noop, () => window.location.href.split("#")[0], () => url);
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);

  const copy = async () => {
    try { await navigator.clipboard.writeText(href); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Salin tautan ini:", href); }
  };
  const share = async () => {
    try { await navigator.share({ title, text, url: href }); } catch { /* dibatalkan pengguna */ }
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(`${text}\n${href}`)}`;
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-foni-navy/30 hover:text-foni-navy hover:shadow-md active:translate-y-0";

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Bagikan halaman klub">
      <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Bagikan</span>
      {canShare ? <button type="button" onClick={share} className={btn}><Share2 className="h-3.5 w-3.5 text-foni-orange" /> Bagikan</button> : null}
      <a href={wa} target="_blank" rel="noopener noreferrer" className={btn}><MessageCircle className="h-3.5 w-3.5 text-emerald-500" /> WhatsApp</a>
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? <><Check className="h-3.5 w-3.5 text-emerald-500" /> Tersalin</> : <><Link2 className="h-3.5 w-3.5 text-foni-navy" /> Salin tautan</>}
      </button>
    </div>
  );
}
