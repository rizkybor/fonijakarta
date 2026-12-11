"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Check, Lock, X } from "lucide-react";
import AchievementPatch from "./AchievementPatch";
import { themeOf, type ShowcasePattern } from "./achievementThemes";
import { tierLabel, type Achievement, type Tier } from "@/lib/achievements";
import { fmtDate } from "@/lib/datetime";

/**
 * Tombol lencana: klik (atau Enter/Spasi) membuka modal showcase bergaya khas lencana tersebut.
 * `children` = tampilan lencana + tooltip yang dirender server.
 */
export default function AchievementShowcase({ a, children }: { a: Achievement; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${a.title}: lihat lencana`}
        className="group/tip relative inline-flex cursor-pointer rounded outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-foni-orange">
        {children}
      </button>
      {open ? <ShowcaseModal a={a} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const TIERS: Tier[] = ["bronze", "silver", "gold"];

/** Warna teks yang terbaca di atas warna aksen (hex #rrggbb). */
function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? "#1f2a44" : "#fff";
}

function ShowcaseModal({ a, onClose }: { a: Achievement; onClose: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => onClose(), [onClose]);
  useEffect(() => {
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [close]);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-4" role="presentation">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[3px]" onClick={close} />
      <ShowcaseCard a={a} onClose={close} closeRef={closeBtn} />
    </div>,
    document.body,
  );
}

/** Isi modal (dipisah agar bisa dirender tanpa portal, mis. untuk pratinjau). */
export function ShowcaseCard({ a, onClose, closeRef }: { a: Achievement; onClose?: () => void; closeRef?: RefObject<HTMLButtonElement | null> }) {
  const t = themeOf(a.key);
  const tiered = a.steps.length > 1;
  const light = t.ink === "light";
  const pct = Math.min(100, Math.round((a.progress.value / a.progress.target) * 100));

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ap-show-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl animate-[dialog-in_.22s_ease-out]">
        {/* Hero bertema */}
        <div className="relative h-64 overflow-hidden" style={{ background: t.bg }}>
          <HeroPattern kind={t.pattern} light={light} />
          <div className="absolute left-1/2 top-[46%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" style={{ background: t.glow }} />
          <div className={`absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 ${a.earned ? "ap-showcase-in" : ""}`}>
            <div className={a.earned ? "ap-float" : ""}>
              <AchievementPatch a={a} size={168} uid="showcase" />
            </div>
          </div>
          {!a.earned ? (
            <span className="absolute left-1/2 top-[46%] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-white ring-4 ring-white/30"><Lock className="h-5 w-5" /></span>
          ) : null}
          <p className={`absolute inset-x-0 bottom-3 text-center text-[12px] font-semibold uppercase tracking-[0.2em] ${light ? "text-white/80" : "text-slate-800/70"}`}>{t.tagline}</p>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Tutup"
            className={`absolute right-3 top-3 rounded-full p-1.5 transition-colors ${light ? "bg-white/10 text-white hover:bg-white/20" : "bg-black/5 text-slate-700 hover:bg-black/10"}`}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="h-1" style={{ background: t.accent }} />

        {/* Detail */}
        <div className="px-5 pb-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id="ap-show-title" className="font-display text-[19px] leading-tight text-foni-navy">{a.title}</h2>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${a.earned ? "" : "bg-slate-100 text-slate-500"}`} style={a.earned ? { background: t.accent, color: inkOn(t.accent) } : undefined}>
              {!a.earned ? "Belum diraih" : tiered || a.tier === "legend" ? tierLabel(a.tier) : "Diraih"}
            </span>
          </div>
          {a.earned && a.earnedAt?.label ? (
            <p className="mt-1 text-[12.5px] text-slate-500">Diraih di {a.earnedAt.label}{a.earnedAt.date ? ` · ${fmtDate(a.earnedAt.date)}` : ""}</p>
          ) : null}
          {a.earned && a.count && a.count > 1 && a.tier !== "legend" ? <p className="mt-0.5 text-[12.5px] text-slate-500">Total {a.count}× tercatat</p> : null}

          {tiered ? (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {a.steps.map((st, i) => (
                <div key={st.label} className={`flex flex-col items-center rounded-xl border px-2 pb-2.5 pt-2 text-center ${st.done ? "border-slate-200 bg-slate-50" : "border-dashed border-slate-200"}`}>
                  <AchievementPatch a={{ key: a.key, title: a.title, tier: TIERS[i], earned: st.done }} size={52} uid={`showcase-t${i}`} />
                  <div className="mt-1 text-[11.5px] font-bold text-slate-700">{st.label}</div>
                  <div className="text-[11px] leading-snug text-slate-500">{st.need}</div>
                  {st.done ? <Check className="mt-1 h-3.5 w-3.5 text-emerald-600" /> : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cara meraih</div>
              <p className="mt-1 text-[13px] text-slate-700">{a.steps[0]?.need ?? a.description}</p>
            </div>
          )}

          {!a.earned || a.progress.value < a.progress.target ? (
            <div className="mt-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-slate-600">{a.earned ? "Menuju tingkat berikutnya" : "Progres"}</span>
                <span className="tabular-nums text-slate-500">{a.progress.value}/{a.progress.target}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: t.accent }} />
              </div>
            </div>
          ) : null}
        </div>
    </div>
  );
}

/** Pola dekorasi hero sesuai tema lencana (SVG ringan, murni dekoratif). */
function HeroPattern({ kind, light }: { kind: ShowcasePattern; light: boolean }) {
  const line = light ? "rgba(255,255,255,.14)" : "rgba(31,42,68,.12)";
  const common = { className: "absolute inset-0 h-full w-full", viewBox: "0 0 400 256", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true } as const;
  if (kind === "rays" || kind === "sunrise") {
    const cy = kind === "sunrise" ? 256 : 118;
    return (
      <svg {...common} className={`${common.className} ${kind === "rays" ? "ap-spin-slow" : ""}`} style={{ transformOrigin: "50% 46%" }}>
        {Array.from({ length: 24 }, (_, i) => {
          const a0 = (i * Math.PI * 2) / 24, a1 = a0 + Math.PI / 24, R = 520;
          return <path key={i} d={`M200 ${cy} L${200 + Math.cos(a0) * R} ${cy + Math.sin(a0) * R} L${200 + Math.cos(a1) * R} ${cy + Math.sin(a1) * R} Z`} fill={light ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.22)"} />;
        })}
      </svg>
    );
  }
  if (kind === "contours") {
    return (
      <svg {...common}>
        {[150, 120, 92, 66, 42].map((r, i) => <ellipse key={r} cx={290} cy={150} rx={r * 1.35} ry={r} fill="none" stroke="#6a4630" strokeOpacity={0.18 + i * 0.03} strokeWidth={i === 2 ? 1.6 : 1} transform="rotate(-14 290 150)" />)}
        {[60, 140, 220, 300, 380].map((x) => <line key={x} x1={x} y1={0} x2={x + 18} y2={256} stroke="#3d9ad6" strokeOpacity=".25" strokeWidth=".8" />)}
        <path d="M40 210 L52 188 L64 210 Z" fill="none" stroke="#c2307a" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="352" cy="58" r="11" fill="none" stroke="#c2307a" strokeWidth="2.5" /><circle cx="352" cy="58" r="6.5" fill="none" stroke="#c2307a" strokeWidth="2.5" />
      </svg>
    );
  }
  if (kind === "checker") {
    return (
      <svg {...common}>
        {Array.from({ length: 50 }, (_, i) => ((i + Math.floor(i / 25)) % 2 ? null : <rect key={i} x={(i % 25) * 16} y={Math.floor(i / 25) * 16} width="16" height="16" fill="#1f2a44" opacity=".75" />))}
        <path d="M0 214 Q100 196 200 204 Q300 196 400 214 V256 H0 Z" fill="#4e7d59" opacity=".55" />
      </svg>
    );
  }
  if (kind === "globe") {
    return (
      <svg {...common}>
        {[-80, -40, 0, 40, 80].map((dy) => <ellipse key={dy} cx="200" cy={118 + dy} rx="320" ry="26" fill="none" stroke={line} />)}
        {[60, 130, 200].map((rx) => <ellipse key={rx} cx="200" cy="118" rx={rx} ry="200" fill="none" stroke={line} />)}
      </svg>
    );
  }
  if (kind === "confetti") {
    const C = ["#c2307a", "#86c1c8", "#fff", "#4e7d59", "#1f2a44"];
    return (
      <svg {...common}>
        {Array.from({ length: 34 }, (_, i) => {
          const x = (i * 97) % 400, y = (i * 53) % 230, r = (i * 47) % 180;
          return <rect key={i} x={x} y={y} width="8" height="3.5" rx="1" fill={C[i % C.length]} opacity=".8" transform={`rotate(${r} ${x} ${y})`} className="ap-twinkle" style={{ animationDelay: `${(i % 7) * 0.3}s` }} />;
        })}
      </svg>
    );
  }
  if (kind === "rosette") {
    return (
      <svg {...common}>
        {[180, 140, 100].map((r, i) => <circle key={r} cx="200" cy="118" r={r} fill="none" stroke="#f1b93f" strokeOpacity={0.12 + i * 0.05} strokeWidth="1.2" strokeDasharray="3 6" />)}
        {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <ellipse key={i} cx={200 + Math.cos(a) * 160} cy={118 + Math.sin(a) * 160} rx="9" ry="4" fill="#f1b93f" opacity=".18" transform={`rotate(${(a * 180) / Math.PI + 90} ${200 + Math.cos(a) * 160} ${118 + Math.sin(a) * 160})`} />; })}
      </svg>
    );
  }
  // holo (Legend)
  return (
    <>
      <div className="ap-holo absolute -inset-1/2 opacity-30" style={{ background: "conic-gradient(from 0deg,#5ff0ff,#8a5cff,#ff4fa3,#ffb547,#5ff0ff)" }} />
      <svg {...common}>
        {[170, 135, 100, 68].map((r, i) => <ellipse key={r} cx="200" cy="118" rx={r * 1.4} ry={r * 0.8} fill="none" stroke="#7fe9ff" strokeOpacity={0.12 + i * 0.04} />)}
        {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={(i * 131) % 400} cy={(i * 71) % 220 + 10} r={i % 3 ? 1.2 : 2} fill="#fff" className="ap-twinkle" style={{ animationDelay: `${(i % 5) * 0.4}s` }} />)}
      </svg>
    </>
  );
}
