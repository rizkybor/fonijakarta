"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type Page = { rows: ReactNode[]; hasMore: boolean };

/**
 * Body tabel dengan infinite scroll. Baris pertama dirender server (SSR),
 * halaman berikutnya diambil lewat Server Action yang mengembalikan baris siap render.
 * Beri `key` berbeda saat filter berubah agar state di-reset.
 */
export default function InfiniteTable({
  initial,
  loadMore,
  colSpan,
  empty,
}: {
  initial: Page;
  loadMore: (page: number) => Promise<Page>;
  colSpan: number;
  empty: ReactNode;
}) {
  const [rows, setRows] = useState<ReactNode[]>(initial.rows);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pageRef = useRef(1);
  const sentinel = useRef<HTMLTableRowElement>(null);

  const fetchNext = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    setError(null);
    try {
      const next = await loadMore(pageRef.current + 1);
      pageRef.current += 1;
      setRows((r) => [...r, ...next.rows]);
      setHasMore(next.hasMore);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data berikutnya.");
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, loadMore]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void fetchNext();
    }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [fetchNext, hasMore]);

  return (
    <tbody>
      {rows.length === 0 ? (
        <tr><td colSpan={colSpan}>{empty}</td></tr>
      ) : rows}
      {hasMore || loading || error ? (
        <tr ref={sentinel}>
          <td colSpan={colSpan} className="px-4 py-3 text-center text-[12.5px] text-slate-400">
            {error ? (
              <button type="button" onClick={() => void fetchNext()} className="text-red-600 hover:underline">{error} Coba lagi</button>
            ) : loading ? (
              <span className="inline-flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat…</span>
            ) : (
              <button type="button" onClick={() => void fetchNext()} className="hover:text-slate-600">Muat lebih banyak</button>
            )}
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}
