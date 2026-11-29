export const PAGE_SIZE = 30;

/** Rentang baris PostgREST untuk halaman ke-n (mulai 1). */
export function pageRange(page: number): [number, number] {
  const p = Math.max(1, Math.floor(page));
  return [(p - 1) * PAGE_SIZE, p * PAGE_SIZE - 1];
}

/** Ambil PAGE_SIZE+1 baris lalu potong: tahu ada halaman berikutnya tanpa count. */
export function pageRangePlusOne(page: number): [number, number] {
  const [from] = pageRange(page);
  return [from, from + PAGE_SIZE];
}

export function splitPage<T>(rows: T[]): { rows: T[]; hasMore: boolean } {
  return rows.length > PAGE_SIZE ? { rows: rows.slice(0, PAGE_SIZE), hasMore: true } : { rows, hasMore: false };
}

/** Escape untuk pola ilike. */
export function likePattern(q: string) {
  return `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
}
