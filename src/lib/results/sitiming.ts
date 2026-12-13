/**
 * Parser hasil SiTiming (SPORTident) — berkas "Results" HTML yang diekspor operator timing.
 *
 * Struktur berkas: tiap kelas punya <table id="results-tableN"> (header kolom) dan data baris di JS
 * `if (tableNumber == N) table.DataTable({ … 'data': [[…], …] })`; nama kelas ada di <select id="table-menu">
 * (<option value="N">M18</option>). Kolom dipetakan dari teks header (Pos, BIB, Name, Club, Time),
 * jadi urutan kolom boleh berbeda antar versi.
 *
 * Status (sel Time berisi <span class="disq">…</span>):
 *   rtd / dnf → dnf · dns → dns · dsq / disq → dsq · kode pos (m1, w4, m9-10) → mp (salah/kurang pos) · lainnya → dsq.
 */
export type TimingStatus = "ok" | "dnf" | "dns" | "dsq" | "mp";
export type TimingRow = {
  class: string; rank: number | null; bib: string | null; name: string; club: string;
  time: string | null; status: TimingStatus; /** Teks asli kolom waktu/status dari timing (mis. "m1 w4"). */ raw: string;
};
export type TimingResult = { source: "sitiming"; eventName: string | null; eventDate: string | null; final: boolean; rows: TimingRow[]; classes: string[] };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+|#39);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const text = (s: string) => decode(s.replace(/<[^>]*>/g, " ")).replace(/ /g, " ").replace(/\s+/g, " ").trim();
const meta = (html: string, name: string) => html.match(new RegExp(`<meta[^>]+name="${name}"[^>]+content="([^"]*)"`, "i"))?.[1] ?? null;

export const TIME_RE = /^\d{1,2}(:\d{2}){1,2}$/;

/** Ambil indeks kolom dari baris header pertama (colspan diperhitungkan). */
function columnMap(theadHtml: string) {
  const firstRow = theadHtml.match(/<tr[^>]*>([\s\S]*?)<\/tr>/i)?.[1] ?? "";
  const map: Record<string, number> = {};
  let idx = 0;
  for (const m of firstRow.matchAll(/<th([^>]*)>([\s\S]*?)<\/th>/gi)) {
    const span = Number(m[1].match(/colspan="?(\d+)/i)?.[1] ?? 1);
    const label = text(m[2]).toLowerCase();
    // "Pos" ber-colspan 2: kolom pertama = posisi tampil ("1st"), kolom kedua = nomor urut.
    if (label && !(label in map)) map[label] = idx;
    idx += span;
  }
  return map;
}

function statusOf(raw: string): TimingStatus {
  const t = raw.toLowerCase().trim();
  if (/\b(rtd|dnf|retired)\b/.test(t)) return "dnf";
  if (/\bdns\b/.test(t)) return "dns";
  if (/\b(dsq|disq|dq)\b/.test(t)) return "dsq";
  if (/\b(mp)\b/.test(t) || /^([mw]\d+(-\d+)?\s*)+$/.test(t)) return "mp";
  return "dsq";
}

/** Pastikan berkas ini hasil SiTiming; null bila bukan. */
export function isSiTiming(html: string) {
  return /sitiming/i.test(html) && /results-table\d/.test(html);
}

export function parseSiTiming(html: string): TimingResult {
  if (!isSiTiming(html)) throw new Error("Berkas ini bukan hasil SiTiming (SPORTident). Unggah file Results HTML dari SiTiming.");
  const classNames = new Map<number, string>();
  const menu = html.match(/<select[^>]*id="table-menu"[\s\S]*?<\/select>/i)?.[0] ?? "";
  for (const m of menu.matchAll(/<option[^>]*value="(\d+)"[^>]*>([\s\S]*?)<\/option>/gi)) classNames.set(Number(m[1]), text(m[2]));

  const rows: TimingRow[] = [];
  const classes: string[] = [];
  for (const m of html.matchAll(/tableNumber\s*==\s*(\d+)\s*\)\s*table\.DataTable\(/g)) {
    const n = Number(m[1]);
    const start = html.indexOf("'data':", m.index!);
    if (start < 0) continue;
    // Ambil array JSON 'data' dengan menghitung kurung (string JSON boleh berisi "[" / "]").
    const i = html.indexOf("[", start);
    let depth = 0, inStr = false, end = -1;
    for (let j = i; j < html.length; j++) {
      const ch = html[j];
      if (inStr) { if (ch === "\\") j++; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === "[") depth++;
      else if (ch === "]" && --depth === 0) { end = j; break; }
    }
    if (end < 0) continue;
    let data: string[][];
    try { data = JSON.parse(html.slice(i, end + 1)); } catch { continue; }
    const thead = html.match(new RegExp(`<table[^>]*id="results-table${n}"[\\s\\S]*?<thead>([\\s\\S]*?)</thead>`, "i"))?.[1] ?? "";
    const col = columnMap(thead);
    const cPos = col["pos"] ?? 0, cBib = col["bib"] ?? 2, cName = col["name"] ?? 3, cClub = col["club"] ?? 4, cTime = col["time"] ?? 6;
    const cls = classNames.get(n) ?? `Kelas ${n + 1}`;
    classes.push(cls);
    for (const r of data) {
      const name = text(r[cName] ?? "");
      if (!name) continue;
      const rawTime = r[cTime] ?? "";
      const isDisq = /class="?disq/i.test(rawTime);
      const t = text(rawTime);
      const ok = !isDisq && TIME_RE.test(t);
      const rank = ok ? Number(text(r[cPos] ?? "").match(/\d+/)?.[0]) || null : null;
      rows.push({
        class: cls, rank, bib: text(r[cBib] ?? "") || null, name, club: text(r[cClub] ?? ""),
        time: ok ? t : null, status: ok ? "ok" : isDisq ? statusOf(t) : t ? statusOf(t) : "dns", raw: t,
      });
    }
  }
  if (!rows.length) throw new Error("Tidak ada baris hasil yang terbaca dari berkas ini.");
  return { source: "sitiming", eventName: meta(html, "sitiming:eventname"), eventDate: meta(html, "sitiming:eventdate"), final: /final/i.test(meta(html, "sitiming:pagestatus") ?? ""), rows, classes };
}
