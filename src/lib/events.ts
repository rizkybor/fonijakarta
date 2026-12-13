/** Tanggal hari ini (YYYY-MM-DD) menurut zona waktu Jakarta. */
export function todayJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

export type EventDates = {
  starts_at: string | null;
  ends_at: string | null;
  is_past?: boolean | null;
  /** Hasil sudah diterbitkan panitia (migrasi 6000) = event sudah terselenggara, walau tanggalnya hari ini. */
  results_published_at?: string | null;
};

/**
 * Event dianggap lewat jika tanggal selesai (atau mulai) sudah sebelum hari ini.
 * Baris lama tanpa starts_at memakai flag is_past dari database. Event yang hasilnya sudah terbit selalu dianggap lewat.
 */
export function isEventPast(evt: EventDates, today = todayJakarta()): boolean {
  if (evt.results_published_at) return true;
  const last = evt.ends_at ?? evt.starts_at;
  if (!last) return Boolean(evt.is_past);
  return last < today;
}

/** Urutkan menaik berdasarkan starts_at; tanpa tanggal ditaruh di akhir. */
export function byStartAsc<T extends EventDates>(a: T, b: T): number {
  if (!a.starts_at && !b.starts_at) return 0;
  if (!a.starts_at) return 1;
  if (!b.starts_at) return -1;
  return a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : 0;
}
