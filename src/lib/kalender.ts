/** Kalender kegiatan (halaman /events): jenis agenda, pengaturan, dan bentuk item kalender. */
export const KALENDER_KINDS = [
  { value: "kompetisi", label: "Kompetisi", dot: "bg-[#e0399b]", bar: "bg-[#e0399b]", pill: "bg-[#e0399b]/12 text-[#9d1f68]" },
  { value: "latihan", label: "Latihan", dot: "bg-emerald-500", bar: "bg-emerald-500", pill: "bg-emerald-500/12 text-emerald-800" },
  { value: "workshop", label: "Workshop", dot: "bg-amber-500", bar: "bg-amber-500", pill: "bg-amber-500/15 text-amber-800" },
  { value: "rapat", label: "Rapat", dot: "bg-sky-500", bar: "bg-sky-500", pill: "bg-sky-500/12 text-sky-800" },
  { value: "pendaftaran", label: "Pendaftaran", dot: "bg-violet-500", bar: "bg-violet-500", pill: "bg-violet-500/12 text-violet-800" },
  { value: "libur", label: "Libur", dot: "bg-rose-500", bar: "bg-rose-500", pill: "bg-rose-500/12 text-rose-800" },
  { value: "lainnya", label: "Lainnya", dot: "bg-slate-400", bar: "bg-slate-400", pill: "bg-slate-500/12 text-slate-700" },
] as const;
export type KalenderKind = (typeof KALENDER_KINDS)[number]["value"];
export const KALENDER_KIND_VALUES = KALENDER_KINDS.map((k) => k.value) as [KalenderKind, ...KalenderKind[]];
export const kalenderKind = (k: string) => KALENDER_KINDS.find((x) => x.value === k) ?? KALENDER_KINDS[KALENDER_KINDS.length - 1];

export type KalenderSettings = { enabled: boolean; title: string; description: string; show_events: boolean; kinds: KalenderKind[] };
export const DEFAULT_KALENDER: KalenderSettings = {
  enabled: true,
  title: "Kalender Kegiatan",
  description: "Agenda kompetisi, latihan, workshop, dan kegiatan resmi yang diselenggarakan di Jakarta.",
  show_events: true,
  kinds: [...KALENDER_KIND_VALUES],
};
export function normalizeKalender(v: unknown): KalenderSettings {
  const o = (v && typeof v === "object" ? v : {}) as Partial<KalenderSettings>;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : DEFAULT_KALENDER.enabled,
    title: typeof o.title === "string" && o.title.trim() ? o.title.trim() : DEFAULT_KALENDER.title,
    description: typeof o.description === "string" ? o.description : DEFAULT_KALENDER.description,
    show_events: typeof o.show_events === "boolean" ? o.show_events : DEFAULT_KALENDER.show_events,
    kinds: Array.isArray(o.kinds) ? KALENDER_KIND_VALUES.filter((k) => (o.kinds as string[]).includes(k)) : DEFAULT_KALENDER.kinds,
  };
}

/** Item kalender ternormalisasi (dari kalender_kegiatan atau events). Tanggal YYYY-MM-DD. */
export type CalItem = { id: string; title: string; kind: KalenderKind; start: string; end: string; time: string | null; location: string | null; href: string | null };

export type KalenderRow = {
  id: string; title: string; kind: KalenderKind; starts_on: string; ends_on: string | null; start_time: string | null; end_time: string | null;
  location: string | null; link: string | null; notes: string | null; is_published: boolean; event_id?: string | null; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null;
};

const hm = (t: string | null) => (t ? t.slice(0, 5) : null);
export const timeLabel = (a: string | null, b: string | null) => (hm(a) ? (hm(b) ? `${hm(a)}–${hm(b)}` : hm(a)) : null);

/** Event yang bisa dipilih saat menambah agenda (diisi otomatis ke form). */
export type LinkableEvent = { id: string; title: string; starts_at: string | null; ends_at: string | null; location: string | null; category: string | null };
/** Jenis agenda bawaan untuk event: Workshop → workshop, selain itu kompetisi. */
export const kindForEvent = (category: string | null): KalenderKind => (category === "Workshop" ? "workshop" : "kompetisi");
