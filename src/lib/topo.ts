/**
 * Garis kontur topografi yang benar secara kartografis: diambil dari SATU permukaan ketinggian
 * kontinu (beberapa bukit Gauss + domain warp halus), lalu ditarik isoline-nya dengan marching squares.
 * Isoline dari satu permukaan tidak pernah bersilangan atau bertubrukan; bukit yang berdekatan menyatu
 * seperti medan sebenarnya. Deterministik (tanpa Math.random), aman untuk SSR dan ImageResponse.
 */
export type TopoPeak = { x: number; y: number; r: number; rings: number; seed: number };
export type TopoLine = { d: string; index: boolean };

type Pt = [number, number];

function field(peaks: TopoPeak[], warp: number) {
  const s = peaks.reduce((a, p) => a + p.seed, 0);
  return (x: number, y: number) => {
    // domain warp: membuat bentuk organik tanpa memutus kontinuitas permukaan
    const wx = x + warp * (Math.sin(y / 61 + s) + 0.5 * Math.sin(y / 23 + x / 41 + s * 1.7));
    const wy = y + warp * (Math.cos(x / 67 - s) + 0.5 * Math.cos(x / 29 - y / 37 + s * 0.6));
    let v = 0;
    for (const p of peaks) {
      const dx = (wx - p.x) / (p.r * 1.25), dy = (wy - p.y) / (p.r * 0.8);
      v += Math.exp(-2.2 * (dx * dx + dy * dy));
    }
    return v;
  };
}

/** Buang titik yang nyaris segaris (Douglas–Peucker) agar path ringan. */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len; if (d > best) { best = d; bi = i; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Kurva halus melalui titik tengah antar-titik (kuadratik). */
function smooth(pts: Pt[], closed: boolean) {
  const f = (n: number) => String(Math.round(n));
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (pts.length < 3) return `M${f(pts[0][0])} ${f(pts[0][1])}` + pts.slice(1).map((p) => `L${f(p[0])} ${f(p[1])}`).join("");
  if (closed) {
    const n = pts.length, m0 = mid(pts[n - 1], pts[0]);
    let d = `M${f(m0[0])} ${f(m0[1])}`;
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`; }
    return d + "Z";
  }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) { const m = mid(pts[i], pts[i + 1]); d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`; }
  const last = pts[pts.length - 1];
  return d + `L${f(last[0])} ${f(last[1])}`;
}

const cache = new Map<string, TopoLine[]>();

/**
 * @param levels jumlah garis kontur (bawaan: jumlah ring terbanyak dari peaks)
 * @param indexEvery garis indeks (lebih tebal) tiap n garis
 */
export function topoLines(width: number, height: number, peaks: TopoPeak[], opts: { levels?: number; indexEvery?: number } = {}): TopoLine[] {
  const key = JSON.stringify([width, height, peaks, opts]);
  const hit = cache.get(key);
  if (hit) return hit;

  const L = opts.levels ?? Math.max(...peaks.map((p) => p.rings));
  const every = opts.indexEvery ?? 5;
  const meanR = peaks.reduce((a, p) => a + p.r, 0) / peaks.length;
  const f = field(peaks, meanR * 0.09);
  const cell = Math.max(width, height) / 64;
  const i0 = -1, j0 = -1, nx = Math.ceil(width / cell) + 1, ny = Math.ceil(height / cell) + 1;
  const W = nx - i0 + 1, H = ny - j0 + 1;
  const g = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) g[j * W + i] = f((i + i0) * cell, (j + j0) * cell);
  const at = (i: number, j: number) => g[j * W + i];

  const out: TopoLine[] = [];
  for (let k = 0; k < L; k++) {
    const lv = 0.06 + 0.94 * (k / L);
    const pts = new Map<string, Pt>();
    const adj = new Map<string, string[]>();
    const link = (a: string, b: string) => { (adj.get(a) ?? adj.set(a, []).get(a)!).push(b); (adj.get(b) ?? adj.set(b, []).get(b)!).push(a); };
    const hEdge = (i: number, j: number) => { const key = `h${i},${j}`; if (!pts.has(key)) { const a = at(i, j), b = at(i + 1, j), t = (lv - a) / (b - a); pts.set(key, [(i + i0 + t) * cell, (j + j0) * cell]); } return key; };
    const vEdge = (i: number, j: number) => { const key = `v${i},${j}`; if (!pts.has(key)) { const a = at(i, j), b = at(i, j + 1), t = (lv - a) / (b - a); pts.set(key, [(i + i0) * cell, (j + j0 + t) * cell]); } return key; };

    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      const idx = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const T = () => hEdge(i, j), R = () => vEdge(i + 1, j), B = () => hEdge(i, j + 1), Lf = () => vEdge(i, j);
      const centerHigh = (a + b + c + d) / 4 > lv;
      switch (idx) {
        case 1: case 14: link(Lf(), B()); break;
        case 2: case 13: link(B(), R()); break;
        case 3: case 12: link(Lf(), R()); break;
        case 4: case 11: link(T(), R()); break;
        case 6: case 9: link(T(), B()); break;
        case 7: case 8: link(T(), Lf()); break;
        case 5: if (centerHigh) { link(T(), Lf()); link(B(), R()); } else { link(T(), R()); link(Lf(), B()); } break;
        case 10: if (centerHigh) { link(T(), R()); link(Lf(), B()); } else { link(T(), Lf()); link(B(), R()); } break;
      }
    }

    // Rangkai segmen menjadi polyline (terbuka di tepi, tertutup di dalam)
    const seen = new Set<string>();
    const walk = (start: string) => {
      const chain = [start]; seen.add(start);
      let cur = start;
      for (;;) { const next = (adj.get(cur) ?? []).find((n) => !seen.has(n)); if (!next) break; chain.push(next); seen.add(next); cur = next; }
      return chain;
    };
    const lines: string[] = [];
    for (const [key, nb] of adj) if (nb.length === 1 && !seen.has(key)) { const c = walk(key); lines.push(smooth(simplify(c.map((x) => pts.get(x)!), cell * 0.18), false)); }
    for (const key of adj.keys()) if (!seen.has(key)) { const c = walk(key); if (c.length > 2) { const ring = c.map((x) => pts.get(x)!); ring.push(ring[0]); const sm = simplify(ring, cell * 0.18); sm.pop(); if (sm.length > 2) lines.push(smooth(sm, true)); } }
    if (lines.length) out.push({ d: lines.join(""), index: (k + 1) % every === 0 });
  }
  cache.set(key, out);
  return out;
}
