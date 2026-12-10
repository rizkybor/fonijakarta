/**
 * Lencana pencapaian bergaya patch bordir: tiap lencana punya bentuk & ilustrasi sendiri,
 * bertema orienteering (bendera kontrol, segitiga start, lingkaran finis, kompas, kontur) dan Jakarta (Monas).
 * Tanpa gambar orang. SVG murni (aman untuk server component).
 *
 * Konstruksi seragam (Frame): bayangan tipis → isi → kilau atas → tepi gelap → lapisan logam sesuai tingkat
 * (perunggu/perak/emas/spesial) → jahitan putus-putus. Teks selalu di zona sendiri (pita/pita lengkung/cincin),
 * tidak menimpa ilustrasi. Tingkat juga ditandai bintang 1/2/3.
 */
import type { ReactNode } from "react";
import type { Achievement, Tier } from "@/lib/achievements";

const INK = "#1f2a44", CREAM = "#f7f0dd", SKY = "#86c1c8", SKY2 = "#d3e8e4", ORANGE = "#e8833a", MUSTARD = "#f1b93f",
  GREEN = "#4e7d59", DGREEN = "#2c5040", RED = "#c2503a", DRED = "#8f3426", BROWN = "#6a4630", MAGENTA = "#c2307a";
const FONT = "'Arial Black', 'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Lapisan logam tepi per tingkat. */
const METAL: Record<Tier, [string, string, string]> = {
  bronze: ["#f6c08c", "#a4561f", "#e9a46a"],
  silver: ["#ffffff", "#98a3b1", "#e4e9ef"],
  gold: ["#fff3a6", "#d29510", "#ffdf73"],
  special: ["#8f8ff5", "#0b0b5e", "#4a4ad0"],
  legend: ["#5ff0ff", "#8a5cff", "#ff58a8"],
};
const STITCH: Record<Tier, string> = { bronze: CREAM, silver: "#ffffff", gold: "#fff8d6", special: MUSTARD, legend: "#ffffff" };

const starPath = (cx: number, cy: number, r: number) => {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    p.push(`${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${p.join(" L")} Z`;
};
const circlePath = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const ringPath = (cx: number, cy: number, R: number, r: number, n: number, rot = 0) =>
  `M${Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R; return `${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`; }).join(" L")} Z`;

/** Bintang tingkat: bronze 1, silver 2, gold 3; special tanpa bintang. */
function Stars({ tier, cx, y, r = 4, fill = MUSTARD }: { tier: Tier; cx: number; y: number; r?: number; fill?: string }) {
  const n = tier === "gold" ? 3 : tier === "silver" ? 2 : tier === "bronze" ? 1 : 0;
  const gap = r * 2.7;
  return <>{Array.from({ length: n }, (_, i) => <path key={i} d={starPath(cx + (i - (n - 1) / 2) * gap, y, r)} fill={fill} stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />)}</>;
}
/** Bendera kontrol orienteering (putih/oranye diagonal) pada tiang; (x,y) = puncak tiang. */
const ControlFlag = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-0.9" y="0" width="1.8" height="22" rx="0.6" fill={INK} />
    <path d="M0.9 1 H12.5 V12.5 H0.9 Z" fill="#fff" />
    <path d="M12.5 1 V12.5 H0.9 Z" fill={ORANGE} />
    <path d="M0.9 1 H12.5 V12.5 H0.9 Z" fill="none" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
  </g>
);
/** Monas; (x,y) = tengah dasar, tinggi ≈ 56·s. `fill` = siluet satu warna (tanpa detail). */
function Monas({ x, y, s = 1, fill, stroke = INK }: { x: number; y: number; s?: number; fill?: string; stroke?: string }) {
  const STONE = fill ?? "#d9dde2", GOLD = fill ?? "#e9b13c", sw = fill ? 0 : 1;
  const st = fill ? undefined : stroke;
  return (
    <g transform={`translate(${x - 60 * s} ${y - 84 * s}) scale(${s})`} strokeLinejoin="round">
      <path d="M56.6 44 H63.4 L64.6 70.5 H55.4 Z" fill={STONE} stroke={st} strokeWidth={1.3 * sw} />
      {!fill && <path d="M57.6 45.5 H59.2 L58.6 69.5 H56.8 Z" fill="#fff" opacity="0.7" />}
      <path d="M54.6 41.6 H65.4 L64.2 44.6 H55.8 Z" fill={STONE} stroke={st} strokeWidth={1.2 * sw} />
      {!fill && [57.4, 59.1, 60.9, 62.6].map((lx) => <line key={lx} x1={lx} y1={42.3} x2={lx} y2={44} stroke={stroke} strokeWidth="0.7" />)}
      <rect x="53.6" y="39.4" width="12.8" height="2.4" rx="0.6" fill={STONE} stroke={st} strokeWidth={1.2 * sw} />
      <path d="M60 28.6 C63.6 32 64.2 36.6 62.6 39.4 H57.4 C55.8 36.6 56.4 32 60 28.6 Z" fill={GOLD} stroke={st} strokeWidth={1.1 * sw} />
      {!fill && <path d="M58.2 37.6 Q61.8 36 59 34 Q57.6 32.8 60.4 31.2 M58.6 39 Q62.6 37.8 61.4 35.4" fill="none" stroke={stroke} strokeWidth="0.6" strokeLinecap="round" />}
      <path d="M42.5 70.5 H77.5 L76.4 73.8 H43.6 Z" fill={STONE} stroke={st} strokeWidth={1.3 * sw} />
      <path d="M46.5 73.8 H73.5 Q68.6 78 72.4 84 H47.6 Q51.4 78 46.5 73.8 Z" fill={STONE} stroke={st} strokeWidth={1.3 * sw} />
      {!fill && <rect x="57.8" y="78.6" width="4.4" height="5.4" fill="#8b9096" stroke={stroke} strokeWidth="0.8" />}
    </g>
  );
}
/** Siluet gedung kota: [x, puncak, lebar]. */
const skyline = (ground: number, blds: [number, number, number][], fill: string) =>
  blds.map(([x, top, w], i) => <rect key={i} x={x} y={top} width={w} height={ground - top + 2} fill={fill} />);

/** Teks melengkung (atas: dibaca searah busur atas; bawah: tegak di busur bawah). */
function ArcText({ id, cx, cy, r, text, top = true, size = 9, fill = INK, spacing = 1 }: { id: string; cx: number; cy: number; r: number; text: string; top?: boolean; size?: number; fill?: string; spacing?: number }) {
  const d = top ? `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}` : `M${cx - r} ${cy} A${r} ${r} 0 0 0 ${cx + r} ${cy}`;
  return <>
    <path id={id} d={d} fill="none" />
    <text fontFamily={FONT} fontWeight={900} fontSize={size} fill={fill} letterSpacing={spacing} textAnchor="middle">
      <textPath href={`#${id}`} startOffset="50%">{text}</textPath>
    </text>
  </>;
}
const Label = ({ x, y, text, size = 10, fill = CREAM, spacing = 0.8 }: { x: number; y: number; text: string; size?: number; fill?: string; spacing?: number }) => (
  <text x={x + spacing / 2} y={y} fontFamily={FONT} fontWeight={900} fontSize={size} fill={fill} textAnchor="middle" letterSpacing={spacing}>{text}</text>
);
/** Pita melengkung dengan ujung berlipat; teks di tengah. */
function Ribbon({ y, text, fill = RED, dark = DRED, textFill = CREAM, size = 11, x1 = 14, x2 = 106 }: { y: number; text: string; fill?: string; dark?: string; textFill?: string; size?: number; x1?: number; x2?: number }) {
  const h = 17, sag = 6;
  return <>
    <path d={`M${x1 + 2} ${y + 4} L${x1 - 9} ${y + 6} L${x1 - 4} ${y + 13} L${x1 - 9} ${y + 20} L${x1 + 2} ${y + h + 2} Z`} fill={dark} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d={`M${x2 - 2} ${y + 4} L${x2 + 9} ${y + 6} L${x2 + 4} ${y + 13} L${x2 + 9} ${y + 20} L${x2 - 2} ${y + h + 2} Z`} fill={dark} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d={`M${x1} ${y} Q60 ${y - sag} ${x2} ${y} L${x2} ${y + h} Q60 ${y + h - sag} ${x1} ${y + h} Z`} fill={fill} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    <Label x={60} y={y + h / 2 + size * 0.36 - sag / 2 + 1} text={text} size={size} fill={textFill} spacing={1} />
  </>;
}

/** Bingkai patch: bayangan, isi (ter-clip), kilau, tepi gelap, logam tingkat, jahitan. */
function Frame({ uid, d, tier, base, children }: { uid: string; d: string; tier: Tier; base: string; children?: ReactNode }) {
  const [m1, m2, m3] = METAL[tier];
  return <>
    <defs>
      <clipPath id={`${uid}-clip`}><path d={d} /></clipPath>
      <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={m1} /><stop offset="0.5" stopColor={m2} /><stop offset="1" stopColor={m3} /></linearGradient>
      <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="0.42" stopColor="#fff" stopOpacity="0" /></linearGradient>
    </defs>
    <path d={d} fill={INK} opacity="0.22" transform="translate(0 2.6)" />
    <path d={d} fill={base} />
    <g clipPath={`url(#${uid}-clip)`}>{children}</g>
    <path d={d} fill={`url(#${uid}-gloss)`} />
    <path d={d} fill="none" stroke={INK} strokeWidth="8.5" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={`url(#${uid}-metal)`} strokeWidth="5" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={STITCH[tier]} strokeWidth="0.9" strokeDasharray="2.2 1.8" strokeLinejoin="round" opacity="0.9" />
  </>;
}

type P = { uid: string; tier: Tier; fx?: Achievement["fx"] };

/* 1. Juara 1 – perisai navy bersinar: trofi emas bermotif bendera kontrol, karangan daun salam. */
function Juara({ uid, tier }: P) {
  const d = "M12 18 Q60 3 108 18 L108 76 Q108 112 60 132 Q12 112 12 76 Z";
  const NAVY = "#22305a", NAVY2 = "#2f427a";
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a0 = (i * 2 * Math.PI) / 18, a1 = a0 + Math.PI / 18, R = 90;
    return <path key={i} d={`M60 50 L${60 + Math.cos(a0) * R} ${50 + Math.sin(a0) * R} L${60 + Math.cos(a1) * R} ${50 + Math.sin(a1) * R} Z`} fill={NAVY2} />;
  });
  const leaf = (x: number, y: number, rot: number, k: string) => <ellipse key={k} cx={x} cy={y} rx="2.4" ry="5" fill={GREEN} stroke={INK} strokeWidth="0.8" transform={`rotate(${rot} ${x} ${y})`} />;
  const branch = (side: 1 | -1) => Array.from({ length: 6 }, (_, i) => {
    const t = i / 5, a = Math.PI * (0.62 - t * 0.5), x = 60 - side * Math.cos(a) * 31, y = 56 + Math.sin(a) * 26 - 4;
    return <g key={`${side}${i}`}>{leaf(x - side * 3.2, y, side * (-30 - t * 50), `o${i}`)}{leaf(x + side * 2, y - 2.6, side * (20 - t * 50), `i${i}`)}</g>;
  });
  const sparkle = (x: number, y: number, r: number, k: string) => <path key={k} d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} fill={CREAM} />;
  return <>
    <Frame uid={uid} d={d} tier={tier} base={NAVY}>
      <defs>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffe08a" /><stop offset="0.45" stopColor="#f5b83a" /><stop offset="1" stopColor="#d98a1e" /></linearGradient>
        <radialGradient id={`${uid}-glow`}><stop offset="0" stopColor={ORANGE} stopOpacity="0.75" /><stop offset="1" stopColor={ORANGE} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="120" height="140" fill={NAVY} />
      {rays}
      <circle cx="60" cy="50" r="34" fill={`url(#${uid}-glow)`} />
    </Frame>
    {branch(1)}{branch(-1)}
    {sparkle(30, 30, 3.6, "s1")}{sparkle(91, 26, 2.8, "s2")}{sparkle(95, 44, 2, "s3")}{sparkle(25, 47, 2, "s4")}
    <g stroke={INK} strokeLinejoin="round">
      <path d="M45 33 Q33 33 34 43 Q35 52 47 52" fill="none" strokeWidth="5" /><path d="M45 33 Q33 33 34 43 Q35 52 47 52" fill="none" stroke="#f5b83a" strokeWidth="2.6" />
      <path d="M75 33 Q87 33 86 43 Q85 52 73 52" fill="none" strokeWidth="5" /><path d="M75 33 Q87 33 86 43 Q85 52 73 52" fill="none" stroke="#e5a02c" strokeWidth="2.6" />
      <path d="M42 26 H78 Q79 54 60 60 Q41 54 42 26 Z" fill={`url(#${uid}-gold)`} strokeWidth="2" />
      <rect x="40.5" y="23.5" width="39" height="4.5" rx="1.6" fill="#ffe08a" strokeWidth="1.6" />
      <path d="M56.5 59.5 H63.5 L62.5 68 H57.5 Z" fill="#e5a02c" strokeWidth="1.6" />
      <path d="M49 68 H71 L73 74 H47 Z" fill="#f5b83a" strokeWidth="1.6" />
      <rect x="44" y="74" width="32" height="7" rx="1.2" fill={BROWN} strokeWidth="1.6" />
    </g>
    <path d="M53 34 H67 V46 H53 Z" fill="#fff" />
    <path d="M67 34 V46 H53 Z" fill={ORANGE} />
    <path d="M53 34 H67 V46 H53 Z" fill="none" stroke={INK} strokeWidth="1.2" />
    <path d="M46.5 30 Q46.5 46 53 53" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
    <Ribbon y={88} text="JUARA 1" size={12} />
    <Stars tier={tier} cx={60} y={118} />
  </>;
}

/* 2. Hattrick – lingkaran: tiga bendera kontrol menaiki bukit saat senja. */
function Hattrick({ uid, tier }: P) {
  const C = 68;
  return <>
    <Frame uid={uid} d={circlePath(60, C, 55)} tier={tier} base={CREAM} />
    <defs>
      <clipPath id={`${uid}-w`}><circle cx="60" cy={C} r="35" /></clipPath>
      <linearGradient id={`${uid}-dusk`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ORANGE} /><stop offset="1" stopColor={MUSTARD} /></linearGradient>
    </defs>
    <g clipPath={`url(#${uid}-w)`}>
      <rect x="20" y="30" width="80" height="80" fill={`url(#${uid}-dusk)`} />
      <circle cx="46" cy="58" r="9" fill={CREAM} opacity="0.85" />
      <path d="M20 112 L20 94 Q30 92 38 92 Q48 90 55 85 Q62 82 68 80 Q74 77 79 76 Q90 74 100 79 V112 Z" fill={BROWN} />
      <path d="M20 112 L20 102 Q44 96 62 99 Q82 94 100 98 V112 Z" fill={DGREEN} />
      <ControlFlag x={38} y={74} s={0.82} /><ControlFlag x={58} y={65} s={0.9} /><ControlFlag x={78} y={55} s={0.98} />
    </g>
    <circle cx="60" cy={C} r="35" fill="none" stroke={INK} strokeWidth="2.6" />
    <ArcText id={`${uid}-t`} cx={60} cy={C} r={40.5} text="HATTRICK JUARA" size={8.6} spacing={1.4} />
    <ArcText id={`${uid}-b`} cx={60} cy={C} r={45.5} text="3× BERTURUT-TURUT" top={false} size={6.6} spacing={1} />
    <path d={starPath(17.5, C, 3.6)} fill={ORANGE} stroke={INK} strokeWidth="0.8" /><path d={starPath(102.5, C, 3.6)} fill={ORANGE} stroke={INK} strokeWidth="0.8" />
  </>;
}

/* 3. Langganan Podium – lengkung: panggung 3D emas-perak-perunggu, senja Jakarta & konfeti. */
function Podium({ uid, tier }: P) {
  const d = "M16 130 L16 58 A44 44 0 0 1 104 58 L104 130 Z";
  const block = (x: number, top: number, w: number, front: string, side: string, n: string, size: number) => <g>
    <path d={`M${x} ${top} L${x + 4} ${top - 4} H${x + w + 4} L${x + w} ${top} Z`} fill={side} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <rect x={x} y={top} width={w} height={106 - top} fill={front} stroke={INK} strokeWidth="1.8" />
    <rect x={x + 2.5} y={top + 2.5} width="2.2" height={106 - top - 6} fill="#fff" opacity="0.45" />
    <Label x={x + w / 2} y={top + size + 3} text={n} size={size} fill={INK} spacing={0} />
  </g>;
  const confetti: [number, number, number, string][] = [[30, 46, 20, MAGENTA], [42, 36, -30, CREAM], [80, 40, 35, SKY], [92, 56, -15, CREAM], [74, 48, 60, GREEN], [50, 50, 10, SKY], [26, 62, -40, GREEN], [96, 72, 25, MAGENTA]];
  return <>
    <Frame uid={uid} d={d} tier={tier} base={ORANGE}>
      <defs><linearGradient id={`${uid}-dusk`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9703a" /><stop offset="0.6" stopColor="#f6a94a" /><stop offset="1" stopColor="#ffd98a" /></linearGradient></defs>
      <rect width="120" height="140" fill={`url(#${uid}-dusk)`} />
      {Array.from({ length: 12 }, (_, i) => { const a0 = Math.PI + (i * Math.PI) / 12, a1 = a0 + Math.PI / 24; return <path key={i} d={`M60 92 L${60 + Math.cos(a0) * 90} ${92 + Math.sin(a0) * 90} L${60 + Math.cos(a1) * 90} ${92 + Math.sin(a1) * 90} Z`} fill="#fff" opacity="0.13" />; })}
      <circle cx="60" cy="70" r="20" fill="#ffe7a8" opacity="0.8" />
      <Monas x={25} y={96} s={0.85} fill="#a8452e" />
      {skyline(96, [[36, 74, 7], [86, 70, 8], [95, 62, 7], [103, 76, 6]], "#a8452e")}
      {confetti.map(([x, y, r, c], i) => <rect key={i} x={x - 2} y={y - 1} width="4" height="2" fill={c} transform={`rotate(${r} ${x} ${y})`} />)}
      <rect y="96" width="120" height="12" fill={DRED} />
      {block(27, 76, 20, "#cfd6df", "#eef2f6", "2", 10)}
      {block(71, 84, 20, "#d98c4a", "#efb27a", "3", 9)}
      {block(48, 62, 22, "#f5c242", "#ffe08a", "1", 13)}
      <rect y="106" width="120" height="40" fill={INK} />
    </Frame>
    <Label x={60} y={121} text="PODIUM" size={11} spacing={2.2} />
    <Stars tier={tier} cx={60} y={30} fill={CREAM} />
  </>;
}

/* 4. Finisher – segi delapan: gerbang finis berbendera kotak-kotak, prisma kontrol, pita putus & 5 centang beruntun. */
function Finis({ uid, tier }: P) {
  const d = "M38 10 H82 L108 36 V102 L82 128 H38 L12 102 V36 Z";
  const checker = Array.from({ length: 26 }, (_, i) => {
    const col = i % 13, row = Math.floor(i / 13);
    return (col + row) % 2 ? null : <rect key={i} x={34 + col * 4} y={34 + row * 4} width="4" height="4" fill={INK} />;
  });
  const post = (x: number) => <g>
    <rect x={x - 2.2} y="32" width="4.4" height="42" fill={CREAM} stroke={INK} strokeWidth="1.4" />
    {[40, 50, 60, 70].map((y) => <rect key={y} x={x - 2.2} y={y} width="4.4" height="4" fill={RED} />)}
    <rect x={x - 2.2} y="32" width="4.4" height="42" fill="none" stroke={INK} strokeWidth="1.4" />
  </g>;
  return <>
    <Frame uid={uid} d={d} tier={tier} base={SKY2}>
      <defs><linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6fbfdc" /><stop offset="1" stopColor="#dff2ee" /></linearGradient></defs>
      <rect width="120" height="140" fill={`url(#${uid}-sky)`} />
      {Array.from({ length: 10 }, (_, i) => { const a0 = Math.PI + (i * Math.PI) / 10, a1 = a0 + Math.PI / 20; return <path key={i} d={`M60 66 L${60 + Math.cos(a0) * 80} ${66 + Math.sin(a0) * 80} L${60 + Math.cos(a1) * 80} ${66 + Math.sin(a1) * 80} Z`} fill="#fff" opacity="0.18" />; })}
      <path d="M0 72 Q30 60 60 66 Q90 60 120 70 V100 H0 Z" fill={DGREEN} />
      <path d="M0 78 Q40 70 120 78 V100 H0 Z" fill={GREEN} />
      <path d="M53 70 H67 L84 94 H36 Z" fill="#ecd7a6" />
      <path d="M60 72 V92" stroke="#fff" strokeWidth="1.2" strokeDasharray="3 3" />
      {/* Deret centang = rangkaian finis sah berturut-turut */}
      {[44, 52, 60, 68, 76].map((x) => <g key={x}>
        <circle cx={x} cy="22" r="3.4" fill={MUSTARD} stroke={INK} strokeWidth="1" />
        <path d={`M${x - 1.6} 22 L${x - 0.4} 23.3 L${x + 1.8} 20.6`} fill="none" stroke={INK} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      </g>)}
      {post(34)}{post(86)}
      <rect x="34" y="34" width="52" height="8" fill="#fff" />
      {checker}
      <rect x="34" y="34" width="52" height="8" fill="none" stroke={INK} strokeWidth="1.5" />
      <line x1="60" y1="42" x2="60" y2="46" stroke={INK} strokeWidth="0.9" />
      <path d="M54 46 H66 V56 H54 Z" fill="#fff" /><path d="M66 46 V56 H54 Z" fill={ORANGE} />
      <path d="M54 46 H66 V56 H54 Z" fill="none" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M36 62 Q44 64 52 61 L50 66 Q44 67 36 65 Z" fill={MAGENTA} stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M84 62 Q76 64 68 61 L70 66 Q76 67 84 65 Z" fill={MAGENTA} stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      <rect y="92" width="120" height="50" fill={GREEN} />
      <rect y="92" width="120" height="17" fill={INK} />
    </Frame>
    <Label x={60} y={104.5} text="FINISHER" size={10} spacing={2} />
    <Stars tier={tier} cx={60} y={118} r={3.6} />
  </>;
}

/* 5. Orienteer – potongan peta orienteering (warna standar IOF): lintasan start → 1 → 2 → 3 → finis. */
function Orienteer({ uid, tier }: P) {
  const d = "M10 28 Q10 12 26 12 H94 Q110 12 110 28 V112 Q110 128 94 128 H26 Q10 128 10 112 Z";
  const OPEN = "#f6d873", VEG = "#a9d98e", WATER = "#3d9ad6";
  // Titik lintasan: start (segitiga), kontrol 1–3, finis (lingkaran ganda).
  const pts: [number, number][] = [[24, 42], [36, 74], [70, 82], [90, 52], [60, 46]];
  const legs = pts.slice(1).map(([x, y], i) => {
    const [x0, y0] = pts[i], dx = x - x0, dy = y - y0, L = Math.hypot(dx, dy), t0 = (i === 0 ? 7 : 7.5) / L, t1 = 7.5 / L;
    return <line key={i} x1={x0 + dx * t0} y1={y0 + dy * t0} x2={x - dx * t1} y2={y - dy * t1} />;
  });
  const num: [number, number, string][] = [[44.5, 70, "1"], [80.5, 90.5, "2"], [101, 48, "3"]];
  return <>
    <Frame uid={uid} d={d} tier={tier} base="#fdfbf3">
      <rect width="120" height="140" fill="#fdfbf3" />
      <path d="M0 0 H58 Q50 18 34 24 Q20 30 0 34 Z" fill={OPEN} />
      <path d="M74 94 Q80 76 98 74 Q112 72 120 80 V94 Z" fill={OPEN} />
      <path d="M14 94 Q16 84 30 86 Q44 82 52 94 Z M96 14 Q90 26 104 30 Q114 32 120 26 V0 H96 Z" fill={VEG} />
      {[[16, 11, 1.4], [10, 6.5, 1], [4.5, 2.8, 1]].map(([rx, ry, w], i) => <ellipse key={i} cx="88" cy="50" rx={rx} ry={ry} fill="none" stroke={BROWN} strokeOpacity="0.75" strokeWidth={w} transform="rotate(-18 88 50)" />)}
      <path d="M0 66 Q22 56 40 62 Q60 70 78 62 Q96 54 120 60" fill="none" stroke={WATER} strokeWidth="3" strokeLinecap="round" />
      <path d="M0 104 Q30 96 50 54 Q62 30 120 36" fill="none" stroke={INK} strokeWidth="1.1" strokeDasharray="3 2" />
      {[22, 42, 62, 82, 102].map((x) => <line key={x} x1={x} y1="0" x2={x + 6} y2="100" stroke={WATER} strokeOpacity="0.45" strokeWidth="0.7" />)}
      <g fill="none" stroke={MAGENTA} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M24 34.5 L30.6 46 H17.4 Z" />
        {legs}
        {pts.slice(1, 4).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" />)}
        <circle cx={pts[4][0]} cy={pts[4][1]} r="6.4" /><circle cx={pts[4][0]} cy={pts[4][1]} r="3.8" />
      </g>
      {num.map(([x, y, t]) => <text key={t} x={x} y={y} fontFamily={FONT} fontWeight={900} fontSize="8" fill={MAGENTA} textAnchor="middle" stroke="#fdfbf3" strokeWidth="2" paintOrder="stroke">{t}</text>)}
      <rect y="94" width="120" height="50" fill={INK} />
      <rect y="94" width="120" height="1.6" fill={MAGENTA} />
    </Frame>
    <Label x={60} y={109} text="ORIENTEER" size={10} spacing={1.4} />
    <Stars tier={tier} cx={60} y={119.5} r={3.3} />
  </>;
}

/* 6. Langkah Pertama – cap bergerigi: Monas di depan matahari terbit & segitiga start. */
function Debut({ uid, tier }: P) {
  const C = 68;
  return <>
    <Frame uid={uid} d={ringPath(60, C, 56, 51.5, 26)} tier={tier} base={MUSTARD} />
    <defs><clipPath id={`${uid}-w`}><circle cx="60" cy={C} r="31" /></clipPath></defs>
    <circle cx="60" cy={C} r="43" fill={CREAM} stroke={INK} strokeWidth="2.2" />
    <g clipPath={`url(#${uid}-w)`}>
      <rect x="25" y="35" width="70" height="70" fill={SKY2} />
      {Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 8; return <line key={i} x1={60 + Math.cos(a) * 14} y1={80 + Math.sin(a) * 14} x2={60 + Math.cos(a) * 26} y2={80 + Math.sin(a) * 26} stroke={ORANGE} strokeWidth="2.4" strokeLinecap="round" />; })}
      <circle cx="60" cy="80" r="10" fill={ORANGE} />
      <Monas x={60} y={80.5} s={0.6} fill={INK} />
      <rect x="25" y="80" width="70" height="30" fill={GREEN} />
    </g>
    <path d="M60 86 L67.5 98.5 L52.5 98.5 Z" fill="none" stroke={MAGENTA} strokeWidth="2.6" strokeLinejoin="round" />
    <circle cx="60" cy={C} r="31" fill="none" stroke={INK} strokeWidth="2.2" />
    <ArcText id={`${uid}-t`} cx={60} cy={C} r={34.5} text="LANGKAH PERTAMA" size={6.8} spacing={0.9} />
    <ArcText id={`${uid}-b`} cx={60} cy={C} r={39.5} text="★  START  ★" top={false} size={6.4} spacing={1.4} />
  </>;
}

/* 7. Duta Jakarta – lambang segi lima: Monas, taman kota & bendera kontrol. */
function Duta({ uid, tier }: P) {
  const d = "M10 12 H110 V86 L60 130 L10 86 Z";
  const BLUE = "#6fc0e6";
  const cloud = (x: number, y: number, s: number, k: string) => (
    <path key={k} d={`M${x - 9 * s} ${y} a${4 * s} ${4 * s} 0 0 1 ${6 * s} ${-4 * s} a${5 * s} ${5 * s} 0 0 1 ${9 * s} ${-1 * s} a${3.6 * s} ${3.6 * s} 0 0 1 ${4 * s} ${5 * s} Z`} fill="#fff" />
  );
  const tree = (x: number, r: number, k: string) => (
    <g key={k}>
      <path d={`M${x} 84 V${84 - r * 1.6} M${x} ${84 - r * 0.9} l${-r * 0.45} ${-r * 0.45} M${x} ${84 - r * 1.1} l${r * 0.45} ${-r * 0.45}`} stroke={INK} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <circle cx={x} cy={84 - r * 1.75} r={r} fill="#6cbf4a" stroke={INK} strokeWidth="1.2" />
      <circle cx={x + r * 0.35} cy={84 - r * 2.1} r={r * 0.22} fill="#fff" opacity="0.55" />
    </g>
  );
  return <>
    <Frame uid={uid} d={d} tier={tier} base={CREAM}>
      <rect width="120" height="140" fill={CREAM} />
      <circle cx="60" cy="82" r="50" fill={BLUE} />
      {cloud(29, 54, 1, "c1")}{cloud(92, 47, 0.9, "c2")}{cloud(84, 68, 0.7, "c3")}
      <Monas x={60} y={84} />
      {tree(19, 5.2, "t1")}{tree(31, 4, "t2")}{tree(40, 3.2, "t3")}{tree(89, 4, "t5")}{tree(101, 5.2, "t6")}
      <ControlFlag x={78} y={71.5} s={0.57} />
      <rect y="84" width="120" height="60" fill={DGREEN} />
      <rect y="83.4" width="120" height="1.4" fill={INK} />
    </Frame>
    <Ribbon y={91} text="DUTA JAKARTA" size={8.2} fill={ORANGE} dark="#b45f22" textFill={INK} />
    <Stars tier={tier} cx={60} y={22} fill={MUSTARD} />
  </>;
}

/* 8. Kebanggaan DKI – roset: Monas emas, padi & kapas (lambang DKI), pita menjuntai. */
function Bangga({ uid, tier }: P) {
  const C = 56;
  const at = (a: number, r = 28) => [60 + Math.cos(a) * r, C + Math.sin(a) * r] as const;
  /* Padi (kiri) & kapas (kanan) – motif lambang DKI Jakarta. */
  const padi = (a: number, k: string) => { const [x, y] = at(a); return <ellipse key={k} cx={x} cy={y} rx="3.6" ry="1.9" fill={MUSTARD} stroke={INK} strokeWidth="0.5" transform={`rotate(${(a * 180) / Math.PI + 90} ${x} ${y})`} />; };
  const kapas = (a: number, k: string) => { const [x, y] = at(a); return <g key={k}>{[[-1.3, 0.6], [1.3, 0.6], [0, -1]].map(([dx, dy], j) => <circle key={j} cx={x + dx} cy={y + dy} r="1.9" fill="#fff" stroke={INK} strokeWidth="0.45" />)}<circle cx={x} cy={y + 0.2} r="1.3" fill="#fff" /></g>; };
  return <>
    <path d="M42 90 L32 134 L43 127 L51 136 L57 96 Z" fill={RED} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M78 90 L88 134 L77 127 L69 136 L63 96 Z" fill={INK} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    <Frame uid={uid} d={ringPath(60, C, 51, 46, 24, -Math.PI / 2)} tier={tier} base={MUSTARD} />
    <circle cx="60" cy={C} r="36" fill={RED} stroke={INK} strokeWidth="2.2" />
    <circle cx="60" cy={C} r="32.5" fill="none" stroke={CREAM} strokeWidth="0.9" strokeDasharray="1.4 2.2" />
    <path d={`M${at(Math.PI * 0.56)[0]} ${at(Math.PI * 0.56)[1]} A28 28 0 0 1 ${at(Math.PI * 1.1)[0]} ${at(Math.PI * 1.1)[1]} M${at(Math.PI * 0.44)[0]} ${at(Math.PI * 0.44)[1]} A28 28 0 0 0 ${at(Math.PI * 0.04)[0]} ${at(Math.PI * 0.04)[1]}`} fill="none" stroke={CREAM} strokeWidth="0.9" opacity="0.8" />
    {Array.from({ length: 7 }, (_, i) => padi(Math.PI * (0.6 + i * 0.075), `l${i}`))}
    {Array.from({ length: 5 }, (_, i) => kapas(Math.PI * (0.4 - i * 0.085), `r${i}`))}
    <ArcText id={`${uid}-t`} cx={60} cy={C} r={25} text="KEBANGGAAN" size={6} fill={CREAM} spacing={1.2} />
    <Monas x={60} y={61} s={0.42} fill={MUSTARD} />
    <Label x={60} y={72} text="DKI" size={14} spacing={1.6} />
  </>;
}

/* 9. Delegasi Internasional – lingkaran: dari Jakarta (Nusantara) ke bendera kontrol dunia. */
function Internasional({ uid, tier }: P) {
  const C = 68;
  return <>
    <Frame uid={uid} d={circlePath(60, C, 55)} tier={tier} base={CREAM} />
    <defs><clipPath id={`${uid}-w`}><circle cx="60" cy={C} r="33" /></clipPath></defs>
    <circle cx="60" cy={C} r="33" fill={SKY} />
    <g clipPath={`url(#${uid}-w)`}>
      <path d="M30 56 Q38 46 50 52 Q56 60 48 68 Q40 72 33 66 Z M62 44 Q76 40 86 50 Q90 62 80 64 Q70 58 66 62 Q58 56 62 44 Z" fill={GREEN} />
      {/* Nusantara */}
      <path d="M36 82 Q42 80 47 85 Q43 87 36 82 Z M49 88 Q56 86 64 89 Q57 91 49 88 Z M66 89.5 Q71 88.6 75 90 Q71 91.4 66 89.5 Z M58 78 Q63 76 66 80 Q62 84 58 82 Z M71 78 Q75 76 77 80 Q74 83 71 81 Z M80 82 Q87 80 92 84 Q87 87 80 85 Z" fill={GREEN} />
      {[-20, -8, 4, 16].map((dy) => <ellipse key={dy} cx="60" cy={C + dy} rx="33" ry="4" fill="none" stroke={CREAM} strokeOpacity="0.5" strokeWidth="0.9" />)}
      {[11, 23].map((rx) => <ellipse key={rx} cx="60" cy={C} rx={rx} ry="33" fill="none" stroke={CREAM} strokeOpacity="0.5" strokeWidth="0.9" />)}
      <path d="M54 87 Q52 66 69.5 58" fill="none" stroke={MAGENTA} strokeWidth="1.3" strokeDasharray="2 1.8" strokeLinecap="round" />
      <ControlFlag x={70} y={42} s={0.78} />
    </g>
    <circle cx="54" cy="87.5" r="2.4" fill={RED} stroke={INK} strokeWidth="0.9" />
    <circle cx="60" cy={C} r="33" fill="none" stroke={INK} strokeWidth="2.4" />
    <ArcText id={`${uid}-t`} cx={60} cy={C} r={39} text="INTERNATIONAL DELEGATION" size={6.1} spacing={0.35} />
    <ArcText id={`${uid}-b`} cx={60} cy={C} r={44} text="•  IOF  •" top={false} size={7.6} spacing={2} />
  </>;
}

/* 10. Jakarta Orienteer (Legend) – gaya modern premium: siluet mawar kompas 8 arah (emas & holografis),
   medali navy berbezel derajat, Monas emas, dan plakat LEGENDA. */
function Legenda({ uid, fx }: P) {
  const C = 62, R = Math.PI / 180;
  const pt = (deg: number, r: number) => `${(60 + Math.sin(deg * R) * r).toFixed(2)} ${(C - Math.cos(deg * R) * r).toFixed(2)}`;
  const kite = (deg: number, tip: number, base: number, light: string, dark: string) => <g key={deg} stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
    <path d={`M60 ${C} L${pt(deg - 22.5, base)} L${pt(deg, tip)} Z`} fill={light} />
    <path d={`M60 ${C} L${pt(deg, tip)} L${pt(deg + 22.5, base)} Z`} fill={dark} />
  </g>;
  const MR = 35;
  return <>
    <defs>
      <linearGradient id={`${uid}-holo`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7fe9ff" /><stop offset="0.5" stopColor="#b18cff" /><stop offset="1" stopColor="#ff7ab8" /></linearGradient>
      <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1b0" /><stop offset="0.55" stopColor="#f5bd45" /><stop offset="1" stopColor="#d9891c" /></linearGradient>
      <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3b8" /><stop offset="0.5" stopColor="#d29510" /><stop offset="1" stopColor="#ffe38a" /></linearGradient>
      <radialGradient id={`${uid}-med`} cx="0.5" cy="0.4" r="0.7"><stop offset="0" stopColor="#2b3f86" /><stop offset="1" stopColor="#0f1838" /></radialGradient>
      <radialGradient id={`${uid}-warm`}><stop offset="0" stopColor="#f5bd45" stopOpacity="0.35" /><stop offset="1" stopColor="#f5bd45" stopOpacity="0" /></radialGradient>
      <clipPath id={`${uid}-mc`}><circle cx="60" cy={C} r={MR - 3} /></clipPath>
      <path id={`${uid}-arc`} d={`M${60 - 25} ${C} A25 25 0 0 1 ${60 + 25} ${C}`} />
    </defs>
    <g opacity="0.22" transform="translate(0 3)">{[0, 90, 180, 270].map((d) => <path key={d} d={`M60 ${C} L${pt(d - 22.5, 30)} L${pt(d, d % 180 ? 54 : 60)} L${pt(d + 22.5, 30)} Z`} fill="#000" />)}</g>
    <g className={fx === "legend" ? "ap-sway" : undefined}>
      {[45, 135, 225, 315].map((d) => kite(d, 48, 26, "#d8f6ff", `url(#${uid}-holo)`))}
      {[0, 90, 180, 270].map((d) => kite(d, d % 180 ? 54 : 60, 30, "#ffe58f", "#d08b16"))}
    </g>
    <circle cx="60" cy={C} r={MR + 1.5} fill={INK} />
    <circle cx="60" cy={C} r={MR} fill={`url(#${uid}-med)`} stroke={`url(#${uid}-ring)`} strokeWidth="3.2" />
    <g clipPath={`url(#${uid}-mc)`}>
      {[34, 26, 19].map((r, i) => <ellipse key={r} cx="64" cy={C + 10} rx={r} ry={r * 0.62} fill="none" stroke="#7fe9ff" strokeOpacity={0.12 + i * 0.04} strokeWidth="0.8" />)}
      <circle cx="60" cy={C + 4} r="22" fill={`url(#${uid}-warm)`} />
    </g>
    {Array.from({ length: 36 }, (_, i) => { const big = i % 9 === 0; return <line key={i} x1={60 + Math.sin(i * 10 * R) * (MR - 2.2)} y1={C - Math.cos(i * 10 * R) * (MR - 2.2)} x2={60 + Math.sin(i * 10 * R) * (MR - (big ? 5.6 : 3.8))} y2={C - Math.cos(i * 10 * R) * (MR - (big ? 5.6 : 3.8))} stroke="#fff3b8" strokeOpacity={big ? 0.9 : 0.45} strokeWidth={big ? 1.1 : 0.6} />; })}
    <text fontFamily={FONT} fontWeight={900} fontSize="4.6" fill="#7fe9ff" letterSpacing="0.9" textAnchor="middle"><textPath href={`#${uid}-arc`} startOffset="50%">ORIENTEERING DKI</textPath></text>
    <Monas x={60} y={88} s={0.6} fill={`url(#${uid}-gold)`} />
    <path d="M50 88 H70" stroke="#f5bd45" strokeWidth="1" strokeLinecap="round" />
    {/* Plakat LEGENDA */}
    <path d="M24 92 H96 L101 99.5 L96 107 H24 L19 99.5 Z" fill={INK} />
    <path d="M25.5 93.6 H94.5 L98.6 99.5 L94.5 105.4 H25.5 L21.4 99.5 Z" fill="#14204a" stroke={`url(#${uid}-ring)`} strokeWidth="1.6" strokeLinejoin="round" />
    <text x={60 + 3.2 / 2} y="103.4" fontFamily={FONT} fontWeight={900} fontSize="10" fill={`url(#${uid}-gold)`} textAnchor="middle" letterSpacing="3.2">LEGEND</text>
    {/* Kilau */}
    {[[20, 24, 3], [101, 30, 2.4], [98, 118, 2.2], [22, 114, 1.8]].map(([x, y, r], i) => <path key={i} d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} fill="#b18cff" className={fx === "legend" ? "ap-twinkle" : undefined} style={fx === "legend" ? { animationDelay: `${i * 0.55}s` } : undefined} />)}
  </>;
}

const DESIGNS: Record<string, (p: P) => React.ReactElement> = {
  juara: Juara, hattrick: Hattrick, podium: Podium, konsisten: Finis, aktif: Orienteer, debut: Debut, duta: Duta, "podium-delegasi": Bangga, iof: Internasional, legenda: Legenda,
};

/** Patch lencana. Belum diraih = abu-abu & pudar. */
/** Kilau menyapu, dipotong tepat mengikuti siluet lencana (mask = desain yang sama dijadikan putih). */
function Shine({ uid, Design, tier }: { uid: string; Design: (p: P) => React.ReactElement; tier: Tier }) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      <defs>
        <filter id={`${uid}-wht`} x="-10%" y="-10%" width="120%" height="120%"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
        <mask id={`${uid}-sil`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="140" height="160">
          <g filter={`url(#${uid}-wht)`}><Design uid={`${uid}-m`} tier={tier} /></g>
        </mask>
        <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.7" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g mask={`url(#${uid}-sil)`}>
        <g className="ap-shine"><rect x="-20" y="-20" width="26" height="190" fill={`url(#${uid}-band)`} transform="skewX(-22)" /></g>
      </g>
    </g>
  );
}

export default function AchievementPatch({ a, size = 88, uid }: { a: Pick<Achievement, "key" | "tier" | "earned" | "title"> & { fx?: Achievement["fx"] }; size?: number; uid?: string }) {
  const Design = DESIGNS[a.key] ?? Juara;
  const id = `ap-${uid ?? a.key}-${size}`;
  const fx = a.earned ? a.fx : undefined;
  const cls = !a.earned ? "opacity-40 grayscale" : fx === "legend" ? "ap-legend" : fx === "elite" ? "ap-elite" : "drop-shadow-[0_4px_6px_rgba(31,42,68,0.22)]";
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} role="img" aria-label={a.title} className={cls}>
      <Design uid={id} tier={a.tier} fx={fx} />
      {fx ? <Shine uid={id} Design={Design} tier={a.tier} /> : null}
    </svg>
  );
}
