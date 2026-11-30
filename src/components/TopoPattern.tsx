/**
 * Pola garis kontur peta topografi (deterministik, aman untuk SSR).
 * Beberapa "bukit" dengan cincin kontur organik; dipakai di banner klub dan sidebar SISDAT.
 */
type Peak = { x: number; y: number; r: number; rings: number; seed: number };

export function topoRing(cx: number, cy: number, r: number, seed: number) {
  const n = 48, pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 1.7) + 0.05 * Math.cos(a * 7 + seed * 0.6);
    pts.push(`${(cx + Math.cos(a) * r * k * 1.25).toFixed(1)},${(cy + Math.sin(a) * r * k * 0.8).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

export default function TopoPattern({
  width, height, peaks, stroke = "#ffffff", opacity = 0.1, strokeWidth = 1, indexEvery = 5, className = "",
}: { width: number; height: number; peaks: Peak[]; stroke?: string; opacity?: number; strokeWidth?: number; indexEvery?: number; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke={stroke} strokeOpacity={opacity} strokeLinejoin="round">
        {peaks.flatMap((p, pi) =>
          Array.from({ length: p.rings }, (_, i) => (
            <path key={`${pi}-${i}`} d={topoRing(p.x, p.y, p.r * ((i + 1) / p.rings), p.seed + i * 0.35)} strokeWidth={(i + 1) % indexEvery === 0 ? strokeWidth * 1.9 : strokeWidth} />
          )),
        )}
      </g>
    </svg>
  );
}
