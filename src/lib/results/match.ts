import type { TimingRow } from "@/lib/results/sitiming";

/**
 * Cocokkan baris hasil timing dengan peserta event.
 * Kunci: nama (toleran huruf besar/kecil, tanda baca, nama terpotong) + No. dada + kelas.
 * No. dada saja TIDAK cukup (berkas timing bisa berisi nomor ganda, mis. "015" vs 15).
 *
 *  match  : nama, No. dada, dan kelas sama
 *  check  : kemungkinan orang yang sama tapi ada beda (No. dada / kelas / nama mirip) — perlu dicek
 *  none   : tidak ditemukan
 * Satu peserta hanya dipakai satu kali (skor tertinggi menang).
 */
export type MatchParticipant = { id: string; name: string; bib: string | null; class: string | null; present: boolean };
export type MatchKind = "match" | "check" | "none";
export type MatchedRow = TimingRow & { idx: number; kind: MatchKind; pid: string | null; pname: string | null; pclass: string | null; pbib: string | null; /** Peserta sudah Hadir di registrasi ulang. */ present: boolean; notes: string[] };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const bibKey = (b: string | null | undefined) => { const t = (b ?? "").trim(); if (!t) return ""; return /^\d+$/.test(t) ? String(Number(t)) : t.toLowerCase(); };

/** 0..1: porsi kata yang cocok (kata terakhir boleh terpotong, mis. "putri d" ≈ "putri dewi"). */
export function nameScore(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const ta = x.split(" "), tb = y.split(" ");
  const used = new Set<number>();
  let hit = 0;
  for (const w of ta) {
    const j = tb.findIndex((v, k) => !used.has(k) && (v === w || (w.length >= 1 && v.startsWith(w) && w === ta.at(-1)) || (v.length >= 1 && w.startsWith(v) && v === tb.at(-1))));
    if (j >= 0) { used.add(j); hit++; }
  }
  return hit / Math.max(ta.length, tb.length);
}

export function matchResults(rows: TimingRow[], people: MatchParticipant[]): MatchedRow[] {
  type Cand = { r: number; p: number; score: number; kind: MatchKind; notes: string[] };
  const cands: Cand[] = [];
  rows.forEach((row, r) => {
    people.forEach((p, k) => {
      const ns = nameScore(row.name, p.name);
      const sameBib = Boolean(bibKey(row.bib)) && bibKey(row.bib) === bibKey(p.bib);
      const sameClass = Boolean(p.class) && p.class === row.class;
      if (ns < 0.5 && !(sameBib && ns >= 0.34)) return;
      const notes: string[] = [];
      if (ns < 0.99) notes.push(`Nama di sistem: ${p.name}`);
      if (!sameBib) notes.push(p.bib ? `No. dada di sistem ${p.bib}` : "Belum punya No. dada di sistem");
      // Kelas kosong di sistem bukan konflik: kelas diisi dari berkas timing saat diterapkan.
      if (!p.class) notes.push(`Kelas di sistem kosong → diisi ${row.class}`);
      else if (!sameClass) notes.push(`Kelas di sistem ${p.class} → diubah ke ${row.class} bila diterapkan`);
      // Cocok penuh bila nama & No. dada sama dan kelas sama/kosong; selain itu perlu dicek panitia.
      const kind: MatchKind = ns >= 0.99 && sameBib && (sameClass || !p.class) ? "match" : "check";
      const score = ns * 10 + (sameBib ? 3 : 0) + (sameClass ? 2 : !p.class ? 1 : 0) + (p.present ? 0.5 : 0);
      cands.push({ r, p: k, score, kind, notes });
    });
  });
  cands.sort((a, b) => b.score - a.score);
  const byRow = new Map<number, Cand>(), usedP = new Set<number>();
  for (const c of cands) {
    if (byRow.has(c.r) || usedP.has(c.p)) continue;
    byRow.set(c.r, c); usedP.add(c.p);
  }
  return rows.map((row, idx) => {
    const c = byRow.get(idx);
    if (!c) {
      const owner = people.find((p) => bibKey(p.bib) && bibKey(p.bib) === bibKey(row.bib));
      return { ...row, idx, kind: "none", pid: null, pname: null, pclass: null, pbib: null, present: false, notes: owner ? [`No. dada ${row.bib} di sistem milik ${owner.name}`] : [] };
    }
    const p = people[c.p];
    return { ...row, idx, kind: c.kind, pid: p.id, pname: p.name, pclass: p.class, pbib: p.bib, present: p.present, notes: c.notes };
  });
}
