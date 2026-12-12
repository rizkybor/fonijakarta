import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { originLabel, type ParticipantRow } from "@/lib/participants";

/**
 * Start list berwaktu (daftar waktu mulai) dari peserta yang sudah HADIR.
 * Kelas digilir sesuai urutan; tiap waktu mulai diisi `lepas` peserta dari kelas berbeda
 * (1 = satu per satu, 2 = double, 3 = triple, 4). Kelas yang habis dilewati,
 * jadi dua peserta sekelas tidak pernah start pada waktu yang sama.
 */
export type StartListConfig = {
  /** Jam mulai, "HH:MM" (WIB). */
  start: string;
  /** Interval antar waktu mulai, dalam detik. */
  interval: number;
  /** Jumlah peserta (kelas berbeda) per waktu mulai, 1–4. */
  lepas: number;
  /** Urutan rotasi kelas. Kelas yang tidak disebut ditambahkan di akhir. */
  order: string[];
  /** Urutan peserta di dalam kelas. */
  within: "bib" | "nama";
  /** Judul lintasan, mis. "Lintasan Sprint" (boleh kosong). */
  course: string;
};

export const INTERVAL_OPTIONS = [
  { value: 30, label: "30 detik" }, { value: 60, label: "1 menit" }, { value: 90, label: "1,5 menit" },
  { value: 120, label: "2 menit" }, { value: 180, label: "3 menit" }, { value: 240, label: "4 menit" }, { value: 300, label: "5 menit" },
] as const;

export const LEPAS_OPTIONS = [
  { value: 1, label: "1 kelas (satu per satu)" }, { value: 2, label: "Double (2 kelas)" },
  { value: 3, label: "Triple (3 kelas)" }, { value: 4, label: "4 kelas" },
] as const;

const classIdx = (c: string) => { const i = (ATHLETE_CLASSES as readonly string[]).indexOf(c); return i < 0 ? 999 : i; };

/** Urutan bawaan: putra & putri berselang (M18, W18, M20, W20, …) agar start bersamaan tidak sejenis kelamin semua. */
export function defaultOrder(classes: string[]): string[] {
  const sorted = [...new Set(classes)].sort((a, b) => classIdx(a) - classIdx(b) || a.localeCompare(b));
  const men = sorted.filter((c) => /^M/.test(c)), women = sorted.filter((c) => /^W/.test(c)), other = sorted.filter((c) => !/^[MW]/.test(c));
  const out: string[] = [];
  for (let i = 0; i < Math.max(men.length, women.length); i++) { if (men[i]) out.push(men[i]); if (women[i]) out.push(women[i]); }
  return [...out, ...other];
}

const bibNum = (b: string | null) => { const n = Number(b); return b && Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER; };

export function parseStartListConfig(sp: URLSearchParams | Record<string, string | string[] | undefined>, classes: string[]): StartListConfig {
  const get = (k: string) => { const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  // <input type="time"> bisa mengirim detik ("07:30:00"); cukup jam:menit.
  const t = get("mulai").slice(0, 5);
  const start = /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : "07:30";
  const iv = Number(get("jeda"));
  const interval = INTERVAL_OPTIONS.some((o) => o.value === iv) ? iv : 60;
  const lp = Number(get("lepas"));
  const lepas = lp >= 1 && lp <= 4 ? Math.floor(lp) : 3;
  // Cocokkan tanpa membedakan huruf besar/kecil (m18 → M18, women → Women).
  const known = new Map(classes.map((c) => [c.toUpperCase(), c]));
  const given = get("urutan").split(/[\s,;]+/).map((c) => known.get(c.trim().toUpperCase())).filter((c): c is string => Boolean(c));
  const order = [...new Set(given)];
  for (const c of defaultOrder(classes)) if (!order.includes(c)) order.push(c);
  return { start, interval, lepas, order, within: get("dalam") === "nama" ? "nama" : "bib", course: get("lintasan").slice(0, 60) };
}

export function startListQuery(c: StartListConfig): string {
  const q = new URLSearchParams({ mulai: c.start, jeda: String(c.interval), lepas: String(c.lepas), urutan: c.order.join(","), dalam: c.within });
  if (c.course) q.set("lintasan", c.course);
  return q.toString();
}

export type StartSlotRow = { no: number; time: string; slot: number; class: string; bib: string; name: string; club: string; region: string };

export function fmtClock(totalSec: number, withSec: boolean) {
  const s = ((totalSec % 86400) + 86400) % 86400;
  const hh = String(Math.floor(s / 3600)).padStart(2, "0"), mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
  return withSec ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

/** Susun jadwal. `rows` = peserta event; hanya yang berstatus Hadir dan berkelas yang dijadwalkan. */
export function buildStartList(rows: ParticipantRow[], c: StartListConfig) {
  const hadir = rows.filter((p) => p.status === "checked_in");
  const noClass = hadir.filter((p) => !p.class);
  const queues = new Map<string, ParticipantRow[]>();
  for (const p of hadir) if (p.class) { const q = queues.get(p.class) ?? []; q.push(p); queues.set(p.class, q); }
  for (const q of queues.values()) q.sort((a, b) => (c.within === "bib" ? bibNum(a.bib) - bibNum(b.bib) : 0) || a.name.localeCompare(b.name, "id"));
  const order = [...c.order.filter((k) => queues.has(k)), ...[...queues.keys()].filter((k) => !c.order.includes(k)).sort((a, b) => classIdx(a) - classIdx(b))];

  const [h, m] = c.start.split(":").map(Number);
  const base = h * 3600 + m * 60;
  const withSec = c.interval % 60 !== 0;
  const out: StartSlotRow[] = [];
  let ptr = 0, slot = 0;
  const left = () => order.some((k) => queues.get(k)!.length);
  while (left()) {
    const time = fmtClock(base + slot * c.interval, withSec);
    let taken = 0, scanned = 0;
    while (taken < c.lepas && scanned < order.length) {
      const k = order[ptr % order.length]; ptr++; scanned++;
      const p = queues.get(k)!.shift();
      if (!p) continue;
      taken++;
      out.push({
        no: out.length + 1, time, slot: slot + 1, class: k, bib: p.bib ?? "–", name: p.name,
        club: p.klub?.name ?? originLabel({ klub_name: null, origin_type: p.origin_type, origin_name: p.origin_name }),
        region: p.klub?.region ?? "–",
      });
    }
    slot++;
  }
  const perClass = order.map((k) => ({ class: k, count: out.filter((r) => r.class === k).length }));
  return { rows: out, slots: slot, last: out.at(-1)?.time ?? null, hadir: hadir.length, noClass, perClass, withSec };
}

/** Workbook start list: lembar daftar waktu mulai, rekap per kelas, dan pengaturan yang dipakai. */
export function startListSheets(d: { title: string; dateLabel: string; config: StartListConfig; list: ReturnType<typeof buildStartList> }) {
  const { config: c, list } = d;
  const ivLabel = INTERVAL_OPTIONS.find((o) => o.value === c.interval)?.label ?? `${c.interval} detik`;
  const lepasLabel = LEPAS_OPTIONS.find((o) => o.value === c.lepas)?.label ?? String(c.lepas);
  const byClass = list.perClass.filter((k) => k.count).map((k) => {
    const rs = list.rows.filter((r) => r.class === k.class);
    return [k.class, k.count, rs[0]?.time ?? "", rs.at(-1)?.time ?? ""];
  });
  return [
    {
      name: "Start list",
      columns: [
        { header: "No", width: 6 }, { header: "Waktu mulai", width: 12 }, { header: "Start ke-", width: 9 }, { header: "Kategori", width: 10 },
        { header: "No dada", width: 9 }, { header: "Nama peserta", width: 32 }, { header: "Klub / asal", width: 38 }, { header: "Wilayah", width: 18 },
      ],
      rows: list.rows.map((r) => [r.no, r.time, r.slot, r.class, r.bib === "–" ? "" : r.bib, r.name, r.club, r.region === "–" ? "" : r.region]),
    },
    { name: "Per kelas", columns: [{ header: "Kategori", width: 10 }, { header: "Peserta", width: 9 }, { header: "Start pertama", width: 14 }, { header: "Start terakhir", width: 14 }], rows: byClass },
    {
      name: "Pengaturan",
      columns: [{ header: "Pengaturan", width: 22 }, { header: "Nilai", width: 60 }],
      rows: [
        ["Event", d.title], ["Tanggal", d.dateLabel], ["Lintasan", c.course || "–"], ["Jam mulai", `${c.start} WIB`], ["Interval", ivLabel],
        ["Start bersamaan", lepasLabel], ["Urutan rotasi kelas", c.order.join(", ")], ["Urutan dalam kelas", c.within === "bib" ? "No. dada" : "Nama (A–Z)"],
        ["Jumlah peserta (Hadir)", list.rows.length], ["Jumlah waktu mulai", list.slots], ["Start terakhir", list.last ? `${list.last} WIB` : "–"],
      ],
    },
  ];
}
