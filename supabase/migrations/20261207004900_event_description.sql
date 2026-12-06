-- =============================================================
-- 4900: Deskripsi event
--  - events.description: teks bebas (paragraf dipisah baris kosong), tampil di halaman event publik
--    dan dipakai sebagai deskripsi pratinjau tautan. Kolom ini sudah ada di prod (dibuat manual),
--    migrasi ini meresmikannya di repo.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS description TEXT;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_description_length') THEN
    ALTER TABLE public.events ADD CONSTRAINT events_description_length CHECK (description IS NULL OR char_length(description) <= 5000);
  END IF;
END $$;
