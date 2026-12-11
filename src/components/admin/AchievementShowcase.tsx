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
  // Belum diraih: hanya tooltip (tidak bisa dibuka).
  if (!a.earned) {
    return (
      <span tabIndex={0} aria-label={`${a.title}: belum diraih`} className="group/tip relative inline-flex cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-foni-orange">
        {children}
      </span>
    );
  }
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
  if (kind === "rays") {
    // Lapisan persegi besar (jauh melebihi diagonal hero) diputar di titik pusat lencana,
    // sehingga ujung sinar tidak pernah terlihat terpotong saat berputar.
    const c = light ? "rgba(255,255,255,.075)" : "rgba(255,255,255,.26)";
    return (
      <div className="pointer-events-none absolute left-1/2 top-[46%] h-[1000px] w-[1000px] -translate-x-1/2 -translate-y-1/2" aria-hidden>
        <div className="ap-spin-slow h-full w-full rounded-full"
          style={{ background: `repeating-conic-gradient(from 0deg, ${c} 0deg 7.5deg, transparent 7.5deg 15deg)`, maskImage: "radial-gradient(circle, #000 0 22%, transparent 48%)", WebkitMaskImage: "radial-gradient(circle, #000 0 22%, transparent 48%)" }} />
      </div>
    );
  }
  if (kind === "sunrise") {
    return (
      <div className="pointer-events-none absolute left-1/2 top-full h-[1000px] w-[1000px] -translate-x-1/2 -translate-y-1/2" aria-hidden>
        <div className="h-full w-full" style={{ background: "repeating-conic-gradient(from 0deg, rgba(255,255,255,.24) 0deg 7.5deg, transparent 7.5deg 15deg)", maskImage: "radial-gradient(circle, #000 0 18%, transparent 45%)", WebkitMaskImage: "radial-gradient(circle, #000 0 18%, transparent 45%)" }} />
      </div>
    );
  }
  if (kind === "contours") return <OMap common={common} />;
  if (kind === "checker") return <FinishScene common={common} />;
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
  return <CosmicScene common={common} />;
}

/* ---------- Peta orienteering (ISOM) untuk hero "Orienteer" ---------- */

type Pt = [number, number];
/** Kurva tertutup halus (Catmull-Rom → Bézier) dari titik-titik. */
function smoothClosed(pts: Pt[]) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}
/** Satu garis kontur: lingkaran yang radiusnya diganggu harmonik (sama untuk semua level → kontur bersarang alami). */
function contour(cx: number, cy: number, r: number, k: number, h: { a: number; f: number; p: number }[], stretch: [number, number], rot: number) {
  const pts: Pt[] = [];
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const rr = r * (1 + h.reduce((s, x) => s + x.a * k * Math.sin(x.f * t + x.p), 0));
    const x = Math.cos(t) * rr * stretch[0], y = Math.sin(t) * rr * stretch[1];
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return smoothClosed(pts);
}
const HILLS = [
  { cx: 268, cy: 132, rs: [26, 50, 76, 104, 134, 166, 200, 236], stretch: [1.45, 1] as [number, number], rot: -0.32, h: [{ a: 0.16, f: 2, p: 0.6 }, { a: 0.09, f: 3, p: 2.1 }, { a: 0.05, f: 5, p: 4.0 }] },
  { cx: 86, cy: 70, rs: [14, 34, 56], stretch: [1.3, 0.9] as [number, number], rot: 0.5, h: [{ a: 0.14, f: 2, p: 1.7 }, { a: 0.08, f: 3, p: 0.3 }] },
  { cx: 120, cy: 214, rs: [12, 30], stretch: [1.6, 0.8] as [number, number], rot: -0.1, h: [{ a: 0.12, f: 3, p: 2.6 }] },
];
const CONTOURS = HILLS.flatMap((hl, hi) => hl.rs.map((r, i) => ({
  d: contour(hl.cx, hl.cy, r, 0.6 + i * 0.12, hl.h, hl.stretch, hl.rot),
  index: hi === 0 && i === 4,
})));
const BROWN = "#b9662b", PURPLE = "#c2307a";

function OMap({ common }: { common: Record<string, unknown> }) {
  return (
    <svg {...common}>
      {/* Area terbuka (kuning) & vegetasi (hijau) */}
      <path d="M-10 -10 H150 Q170 30 132 52 Q96 70 70 40 Q40 18 -10 30 Z" fill="#f8d26a" opacity=".55" />
      <path d="M310 196 Q340 170 380 178 Q420 186 420 266 H300 Q290 224 310 196 Z" fill="#f8d26a" opacity=".5" />
      <path d="M170 30 Q200 8 236 22 Q252 44 226 60 Q196 70 178 56 Z" fill="#9fd89a" opacity=".55" />
      <path d="M-10 150 Q30 140 46 166 Q52 196 20 206 Q0 210 -10 204 Z" fill="#9fd89a" opacity=".5" />
      {/* Air: danau kecil & sungai */}
      <path d="M352 52 Q372 40 388 54 Q394 72 374 78 Q352 78 352 52 Z" fill="#8fd0f0" stroke="#2e86c8" strokeWidth="1" />
      <path d="M396 82 Q370 110 384 140 Q398 170 380 210" fill="none" stroke="#2e86c8" strokeWidth="1.2" opacity=".8" />
      {/* Garis kontur (indeks lebih tebal) */}
      {CONTOURS.map((c, i) => <path key={i} d={c.d} fill="none" stroke={BROWN} strokeWidth={c.index ? 1.5 : 0.85} opacity=".65" />)}
      {/* Jalan setapak */}
      <path d="M-10 118 Q60 108 112 128 T214 150 Q260 166 300 228 L320 266" fill="none" stroke="#333" strokeWidth="1.1" strokeDasharray="5 3" opacity=".55" />
      {/* Garis utara magnetik */}
      {[30, 110, 190, 270, 350].map((x) => <line key={x} x1={x} y1={-10} x2={x + 10} y2={266} stroke="#2e86c8" strokeWidth=".7" opacity=".5" />)}
      {/* Lintasan (overprint ungu) */}
      <g fill="none" stroke={PURPLE} strokeWidth="2" opacity=".8" strokeLinejoin="round">
        <path d="M34 226 L48 202 L62 226 Z" />
        <path d="M56 210 L82 160" /><circle cx="88" cy="150" r="10" />
        <path d="M98 146 L140 132" opacity=".9" />
        <circle cx="352" cy="214" r="10" /><circle cx="352" cy="214" r="6" />
      </g>
      {/* Pudar di bawah agar tagline terbaca */}
      <defs><linearGradient id="omap-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fdfbf3" stopOpacity="0" /><stop offset="1" stopColor="#fdfbf3" stopOpacity=".95" /></linearGradient></defs>
      <rect x="-10" y="200" width="420" height="66" fill="url(#omap-fade)" />
    </svg>
  );
}

/* ---------- Hero "Finisher": lintasan lari menuju garis finis ---------- */

const PENNANT = ["#c2307a", "#f1b93f", "#1f2a44", "#ffffff", "#86c1c8"];
function Bunting({ y0, sag, n, offset = 0 }: { y0: number; sag: number; n: number; offset?: number }) {
  const at = (t: number): Pt => [-10 + t * 420, y0 + 4 * sag * t * (1 - t)];
  return (
    <g>
      <path d={`M-10 ${y0} Q200 ${y0 + 2 * sag} 410 ${y0}`} fill="none" stroke="#1f2a44" strokeWidth=".9" opacity=".6" />
      {Array.from({ length: n }, (_, k) => {
        const t0 = (k + 0.15) / n, t1 = (k + 0.85) / n, a = at(t0), b = at(t1), m = at((t0 + t1) / 2);
        return <path key={k} d={`M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${m[0]} ${m[1] + 15} Z`} fill={PENNANT[(k + offset) % PENNANT.length]} stroke="#1f2a44" strokeOpacity=".15" strokeWidth=".6" />;
      })}
    </g>
  );
}

function FinishScene({ common }: { common: Record<string, unknown> }) {
  const vx = 200, vy = 150; // titik hilang (di belakang lencana)
  const lane = (x: number) => `M${vx + (x - vx) * 0.16} ${vy} L${x} 266`;
  const rows = [{ y: 207, h: 6 }, { y: 213, h: 7 }];
  const xAt = (x: number, y: number) => vx + (x - vx) * ((y - vy) / (266 - vy));
  return (
    <svg {...common}>
      <defs>
        <radialGradient id="fin-sun" cx="0.85" cy="0.12" r="0.5"><stop offset="0" stopColor="#fff7d6" stopOpacity=".9" /><stop offset="1" stopColor="#fff7d6" stopOpacity="0" /></radialGradient>
        <linearGradient id="fin-track" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9805f" /><stop offset="1" stopColor="#b8472f" /></linearGradient>
        <linearGradient id="fin-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3f6ee" stopOpacity="0" /><stop offset="1" stopColor="#f3f6ee" stopOpacity=".92" /></linearGradient>
      </defs>
      <rect x="-10" y="-10" width="420" height="276" fill="url(#fin-sun)" />
      {/* Awan */}
      {[[60, 70, 1], [330, 92, 0.8], [140, 30, 0.6]].map(([x, y, k], i) => (
        <g key={i} fill="#fff" opacity=".85" transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="0" rx="26" ry="9" /><ellipse cx="-10" cy="-6" rx="12" ry="9" /><ellipse cx="8" cy="-8" rx="14" ry="11" />
        </g>
      ))}
      {/* Siluet kota & pepohonan di cakrawala */}
      <path d="M-10 152 V140 H20 V128 H34 V140 H58 V122 H66 V112 H74 V140 H110 V132 H128 V146 H272 V128 H290 V138 H316 V118 H330 V140 H360 V130 H382 V146 H410 V152 Z" fill="#7fa7b5" opacity=".55" />
      {/* Rumput */}
      <path d="M-10 150 Q100 140 200 148 Q300 140 410 150 V266 H-10 Z" fill="#7fb069" />
      <path d="M-10 176 Q80 160 160 170 L120 266 H-10 Z" fill="#6aa158" opacity=".7" />
      <path d="M410 176 Q320 160 240 170 L280 266 H410 Z" fill="#6aa158" opacity=".7" />
      {/* Lintasan perspektif */}
      <path d={`M${vx - 14} ${vy} L${vx + 14} ${vy} L330 266 L70 266 Z`} fill="url(#fin-track)" />
      {[70, 135, 200, 265, 330].map((x) => <path key={x} d={lane(x)} stroke="#fff" strokeWidth={x === 70 || x === 330 ? 2 : 1.1} opacity=".85" />)}
      {/* Garis finis kotak-kotak (perspektif) */}
      {rows.map((r, ri) => {
        const n = 16, xl0 = xAt(70, r.y), xr0 = xAt(330, r.y), xl1 = xAt(70, r.y + r.h), xr1 = xAt(330, r.y + r.h);
        return Array.from({ length: n }, (_, k) => {
          if ((k + ri) % 2) return null;
          const a0 = xl0 + ((xr0 - xl0) * k) / n, a1 = xl0 + ((xr0 - xl0) * (k + 1)) / n, b0 = xl1 + ((xr1 - xl1) * k) / n, b1 = xl1 + ((xr1 - xl1) * (k + 1)) / n;
          return <path key={`${ri}-${k}`} d={`M${a0} ${r.y} L${a1} ${r.y} L${b1} ${r.y + r.h} L${b0} ${r.y + r.h} Z`} fill="#1f2a44" />;
        });
      })}
      {/* Tiang & bendera bunting */}
      <Bunting y0={16} sag={14} n={14} />
      <Bunting y0={8} sag={24} n={11} offset={2} />
      <rect x="-10" y="221" width="420" height="45" fill="url(#fin-fade)" />
    </svg>
  );
}

/* ---------- Hero "Jakarta Orienteer": langit malam, cincin kompas & halo hologram ---------- */

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 157.3) % 400, y: (i * 89.7) % 200, r: i % 9 === 0 ? 1.6 : i % 3 === 0 ? 1 : 0.6, tw: i % 4 === 0, d: (i % 6) * 0.45,
}));
const CONST: Pt[] = [[34, 40], [62, 28], [88, 44], [80, 72], [112, 84]];
const CONST2: Pt[] = [[318, 30], [346, 52], [372, 40], [360, 80]];

function CosmicScene({ common }: { common: Record<string, unknown> }) {
  return (
    <>
      {/* Aurora lembut */}
      <div className="absolute -left-10 top-6 h-24 w-[130%] -rotate-12 rounded-full opacity-40 blur-2xl" style={{ background: "linear-gradient(90deg,transparent,#5ff0ff 30%,#8a5cff 55%,#ff4fa3 80%,transparent)" }} />
      <svg {...common}>
        {STARS.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#fff" opacity={st.tw ? 1 : 0.6} className={st.tw ? "ap-twinkle" : undefined} style={st.tw ? { animationDelay: `${st.d}s` } : undefined} />)}
        {[CONST, CONST2].map((c, k) => (
          <g key={k}>
            <polyline points={c.map((p) => p.join(",")).join(" ")} fill="none" stroke="#b9c6ff" strokeWidth=".6" opacity=".45" />
            {c.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="1.8" fill="#e6ecff" />)}
          </g>
        ))}
      </svg>
      {/* Cincin kompas berputar (lingkaran → tak pernah terpotong) */}
      <div className="pointer-events-none absolute left-1/2 top-[46%] h-[236px] w-[236px] -translate-x-1/2 -translate-y-1/2" aria-hidden>
        <svg viewBox="-120 -120 240 240" className="ap-spin-slow h-full w-full">
          <circle r="112" fill="none" stroke="#b18cff" strokeOpacity=".35" />
          <circle r="100" fill="none" stroke="#7fe9ff" strokeOpacity=".2" strokeDasharray="2 4" />
          {Array.from({ length: 72 }, (_, i) => {
            const a = (i * Math.PI) / 36, big = i % 6 === 0, r0 = big ? 102 : 106;
            return <line key={i} x1={Math.sin(a) * r0} y1={-Math.cos(a) * r0} x2={Math.sin(a) * 112} y2={-Math.cos(a) * 112} stroke="#d9ccff" strokeOpacity={big ? 0.7 : 0.35} strokeWidth={big ? 1.2 : 0.7} />;
          })}
          {["N", "E", "S", "W"].map((l, i) => {
            const a = (i * Math.PI) / 2;
            return <text key={l} x={Math.sin(a) * 92} y={-Math.cos(a) * 92 + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill={l === "N" ? "#ffb547" : "#d9ccff"} opacity=".85" fontFamily="ui-sans-serif,system-ui">{l}</text>;
          })}
        </svg>
      </div>
      {/* Halo hologram berputar di belakang lencana */}
      <div className="pointer-events-none absolute left-1/2 top-[46%] h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2" aria-hidden>
        <div className="ap-holo h-full w-full rounded-full opacity-70 blur-[6px]"
          style={{ background: "conic-gradient(from 0deg,#5ff0ff,#8a5cff,#ff4fa3,#ffb547,#5ff0ff)", maskImage: "radial-gradient(circle, transparent 54%, #000 60%, transparent 70%)", WebkitMaskImage: "radial-gradient(circle, transparent 54%, #000 60%, transparent 70%)" }} />
      </div>
      {/* Siluet Jakarta + Monas */}
      <svg {...common}>
        <defs><linearGradient id="cos-city" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1650" /><stop offset="1" stopColor="#0b0a24" /></linearGradient></defs>
        <path d="M-10 266 V226 H18 V210 H30 V198 H40 V226 H62 V204 H78 V188 H86 V204 H96 V230 H120 V216 H140 V232 H170 V222 H184 V232 H194 V206 H197 L200 176 L203 206 H206 V232 H216 V222 H230 V232 H262 V212 H276 V196 H290 V212 H300 V228 H322 V206 H332 V192 H342 V206 H352 V226 H380 V214 H396 V226 H410 V266 Z" fill="url(#cos-city)" stroke="#8a5cff" strokeOpacity=".45" strokeWidth=".8" />
        <path d="M196 206 Q200 200 204 206 Z" fill="#ffd36b" />
        <circle cx="200" cy="175" r="2.2" fill="#ffd36b" className="ap-twinkle" />
        {[[34, 212], [70, 196], [82, 214], [134, 222], [282, 204], [290, 218], [336, 200], [388, 220]].map(([x, y], i) => <rect key={i} x={x} y={y} width="2" height="2" fill="#ffd36b" opacity=".7" />)}
      </svg>
    </>
  );
}
