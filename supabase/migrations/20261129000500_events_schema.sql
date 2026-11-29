-- =============================================================
-- 0500: Perbaikan skema events
--  - Formalkan registration_link & organizer (sudah ada di prod, belum di repo)
--  - Tambah starts_at / ends_at (DATE) sebagai sumber kebenaran tanggal
--  - Backfill starts_at dari kolom teks `date` berformat Indonesia
--  - is_past dijaga otomatis oleh trigger dari starts_at/ends_at
-- Kolom `date` (TEXT) dipertahankan sampai frontend pindah ke starts_at.
-- =============================================================

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS registration_link TEXT,
    ADD COLUMN IF NOT EXISTS organizer TEXT,
    ADD COLUMN IF NOT EXISTS starts_at DATE,
    ADD COLUMN IF NOT EXISTS ends_at DATE;

ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_dates_check;
ALTER TABLE public.events
    ADD CONSTRAINT events_dates_check CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at);

-- Parser tanggal Indonesia. Mendukung:
--   "24 Mei 2026"        -> 2026-05-24
--   "5-6 Agustus 2026"   -> 2026-08-05 (dan 2026-08-06 untuk ends_at)
--   "Agustus 2026"       -> 2026-08-01
-- Mengembalikan NULL jika tidak dikenali.
CREATE OR REPLACE FUNCTION public.parse_indo_date(input TEXT, want_end BOOLEAN DEFAULT false)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    s      TEXT := lower(trim(coalesce(input, '')));
    m      TEXT[];
    d1     INT;
    d2     INT;
    mon    INT;
    yr     INT;
    months TEXT[] := ARRAY['januari','februari','maret','april','mei','juni',
                           'juli','agustus','september','oktober','november','desember'];
BEGIN
    IF s = '' THEN RETURN NULL; END IF;

    -- "5-6 agustus 2026" atau "24 mei 2026"
    m := regexp_match(s, '^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?\s+([a-z]+)\s+(\d{4})$');
    IF m IS NOT NULL THEN
        d1  := m[1]::INT;
        d2  := coalesce(m[2]::INT, d1);
        mon := array_position(months, m[3]);
        yr  := m[4]::INT;
    ELSE
        -- "agustus 2026"
        m := regexp_match(s, '^([a-z]+)\s+(\d{4})$');
        IF m IS NULL THEN RETURN NULL; END IF;
        d1  := 1;
        d2  := 1;
        mon := array_position(months, m[1]);
        yr  := m[2]::INT;
    END IF;

    IF mon IS NULL THEN RETURN NULL; END IF;

    RETURN make_date(yr, mon, CASE WHEN want_end THEN d2 ELSE d1 END);
EXCEPTION WHEN others THEN
    RETURN NULL;
END;
$$;

-- Backfill hanya baris yang belum punya starts_at.
UPDATE public.events
SET
    starts_at = public.parse_indo_date(date, false),
    ends_at   = CASE
                    WHEN public.parse_indo_date(date, true) <> public.parse_indo_date(date, false)
                    THEN public.parse_indo_date(date, true)
                    ELSE NULL
                END
WHERE starts_at IS NULL;

-- Jaga is_past sinkron dengan tanggal saat insert/update.
-- Jika starts_at kosong, nilai is_past yang diisi admin dipertahankan.
CREATE OR REPLACE FUNCTION public.events_sync_is_past()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.starts_at IS NOT NULL THEN
        NEW.is_past := coalesce(NEW.ends_at, NEW.starts_at) < current_date;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_sync_is_past ON public.events;
CREATE TRIGGER trg_events_sync_is_past
BEFORE INSERT OR UPDATE OF starts_at, ends_at ON public.events
FOR EACH ROW EXECUTE FUNCTION public.events_sync_is_past();

CREATE INDEX IF NOT EXISTS events_starts_at_idx ON public.events (starts_at);

-- Verifikasi hasil backfill (jalankan terpisah bila perlu):
-- SELECT title, date, starts_at, ends_at, is_past FROM public.events ORDER BY starts_at;
