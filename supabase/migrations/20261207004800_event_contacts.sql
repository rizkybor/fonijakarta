-- =============================================================
-- 4800: Kontak informasi event (mis. WhatsApp panitia/humas)
--  - events.contacts: JSONB array [{ "label": "WhatsApp Humas (Ferry)", "value": "+62 812-..." }]
--    tampil di halaman event publik; nomor telepon otomatis menjadi tautan WhatsApp.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS contacts JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_contacts_array') THEN
    ALTER TABLE public.events ADD CONSTRAINT events_contacts_array CHECK (jsonb_typeof(contacts) = 'array' AND jsonb_array_length(contacts) <= 5);
  END IF;
END $$;
