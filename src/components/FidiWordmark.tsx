import { WORDMARK_DOTS, WORDMARK_H, WORDMARK_PATHS, WORDMARK_W } from "@/lib/fidiWordmark";

/** Wordmark "fidi" sebagai SVG inline. `height` dalam px; warna mengikuti currentColor, titik oranye FONI. */
export default function FidiWordmark({ height = 20, color = "currentColor", accent = "#faae47", className = "", title = "FIDI, FONI DKI Identity" }: { height?: number; color?: string; accent?: string; className?: string; title?: string }) {
  const width = (height * WORDMARK_W) / WORDMARK_H;
  return (
    <svg viewBox={`0 0 ${WORDMARK_W} ${WORDMARK_H}`} width={width} height={height} className={className} role="img" aria-label={title}>
      <title>{title}</title>
      {WORDMARK_PATHS.map((d, i) => <path key={i} d={d} fill={color} />)}
      {WORDMARK_DOTS.map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill={accent} />)}
    </svg>
  );
}
