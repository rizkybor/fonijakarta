-- =============================================================
-- 3900: Meta description berita (opsional)
--  Dipakai untuk <meta name="description">, Open Graph, dan Twitter.
--  Bila kosong, ringkasan (excerpt) tetap dipakai.
-- =============================================================
ALTER TABLE public.berita ADD COLUMN IF NOT EXISTS meta_description TEXT;
DO $$ BEGIN
  ALTER TABLE public.berita ADD CONSTRAINT berita_meta_description_len CHECK (meta_description IS NULL OR char_length(meta_description) <= 300);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMENT ON COLUMN public.berita.meta_description IS 'Meta description untuk mesin pencari & pratinjau tautan (opsional; bawaan: excerpt).';
