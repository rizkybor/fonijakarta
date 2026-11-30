import { topoLines, type TopoPeak } from "@/lib/topo";

/**
 * Pola garis kontur peta topografi (deterministik, aman untuk SSR).
 * Garis diambil dari satu permukaan ketinggian sehingga tidak pernah bersilangan;
 * dipakai di banner klub, sidebar SISDAT, dan halaman masuk.
 */
export default function TopoPattern({
  width, height, peaks, stroke = "#ffffff", opacity = 0.1, strokeWidth = 1, indexEvery = 5, className = "",
}: { width: number; height: number; peaks: TopoPeak[]; stroke?: string; opacity?: number; strokeWidth?: number; indexEvery?: number; className?: string }) {
  const lines = topoLines(width, height, peaks, { indexEvery });
  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke={stroke} strokeOpacity={opacity} strokeLinejoin="round" strokeLinecap="round">
        {lines.map((l, i) => <path key={i} d={l.d} strokeWidth={l.index ? strokeWidth * 1.9 : strokeWidth} />)}
      </g>
    </svg>
  );
}
