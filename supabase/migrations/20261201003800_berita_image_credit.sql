-- =============================================================
-- 3800: Kredit gambar utama berita (opsional)
--  - image_credit: nama sumber/fotografer/pemilik gambar
--  - image_credit_url: tautan sumber gambar
--  Kredit gambar di dalam isi berita disimpan sebagai keterangan di HTML konten (tanpa kolom baru).
-- =============================================================
ALTER TABLE public.berita ADD COLUMN IF NOT EXISTS image_credit TEXT;
ALTER TABLE public.berita ADD COLUMN IF NOT EXISTS image_credit_url TEXT;
DO $$ BEGIN
  ALTER TABLE public.berita ADD CONSTRAINT berita_image_credit_url_check CHECK (image_credit_url IS NULL OR image_credit_url ~* '^https?://');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMENT ON COLUMN public.berita.image_credit IS 'Sumber gambar utama (opsional), mis. nama fotografer atau media.';
COMMENT ON COLUMN public.berita.image_credit_url IS 'Tautan sumber gambar utama (opsional).';
