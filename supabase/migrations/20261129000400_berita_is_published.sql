-- =============================================================
-- 0400: Status draft untuk berita
-- Default true agar semua berita lama tetap tampil.
-- Halaman publik memfilter is_published = true (lihat src/app/berita).
-- =============================================================

ALTER TABLE public.berita
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS berita_published_idx
    ON public.berita (is_published, published_at DESC);
