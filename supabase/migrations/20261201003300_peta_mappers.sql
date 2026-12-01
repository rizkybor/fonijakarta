-- =============================================================
-- 3300: Riwayat mapper peta + kebaruan peta
--  - galeripeta.mappers (JSONB array): [{ kind: 'pembuat' | 'pembaruan', name, date, note }]
--      kind pembuat   = pembuat pertama peta (boleh lebih dari satu orang)
--      kind pembaruan = pembaruan peta; bisa berulang dengan tanggal berbeda
--      date: 'YYYY', 'YYYY-MM', atau 'YYYY-MM-DD'
--  - galeripeta.latest_year (INT, diisi trigger): tahun pembaruan terakhir, atau tahun pembuatan
--    bila belum pernah diperbarui. Dipakai untuk status Peta terbaru / Peta lama (dihitung dari
--    tahun berjalan) serta untuk filter di situs dan SISDAT.
--  - status lama (Active/Update) tidak lagi diisi dari form; diberi nilai bawaan agar insert tetap sah.
--  - Data lama: contact_name dicatat sebagai pembuat dengan tahun pembuatan peta.
-- =============================================================
ALTER TABLE public.galeripeta ADD COLUMN IF NOT EXISTS mappers JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.galeripeta ADD COLUMN IF NOT EXISTS latest_year INT;
DO $$ BEGIN
  ALTER TABLE public.galeripeta ADD CONSTRAINT galeripeta_mappers_array CHECK (jsonb_typeof(mappers) = 'array');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE public.galeripeta ALTER COLUMN status SET DEFAULT 'Active';
COMMENT ON COLUMN public.galeripeta.mappers IS 'Riwayat mapper: [{kind: pembuat|pembaruan, name, date (YYYY[-MM[-DD]]), note}]';
COMMENT ON COLUMN public.galeripeta.latest_year IS 'Tahun pembaruan terakhir atau tahun pembuatan (otomatis).';

CREATE OR REPLACE FUNCTION public.galeripeta_set_latest_year()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE y INT;
BEGIN
    y := CASE WHEN NEW.year ~ '^[0-9]{4}$' THEN NEW.year::INT END;
    SELECT GREATEST(y, MAX(substr(e->>'date', 1, 4)::INT)) INTO y
    FROM jsonb_array_elements(COALESCE(NEW.mappers, '[]'::jsonb)) e
    WHERE e->>'kind' = 'pembaruan' AND e->>'date' ~ '^[0-9]{4}';
    NEW.latest_year := y;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_galeripeta_latest_year ON public.galeripeta;
CREATE TRIGGER trg_galeripeta_latest_year BEFORE INSERT OR UPDATE OF year, mappers ON public.galeripeta
    FOR EACH ROW EXECUTE FUNCTION public.galeripeta_set_latest_year();

-- Data lama: kontak pemetaan dianggap pembuat peta (hanya bila riwayat masih kosong)
UPDATE public.galeripeta
SET mappers = jsonb_build_array(jsonb_build_object('kind', 'pembuat', 'name', contact_name, 'date', year))
WHERE mappers = '[]'::jsonb AND NULLIF(trim(contact_name), '') IS NOT NULL AND year ~ '^[0-9]{4}$';

-- Isi latest_year untuk semua baris (trigger berjalan karena kolom year disentuh)
UPDATE public.galeripeta SET year = year;

CREATE INDEX IF NOT EXISTS galeripeta_latest_year_idx ON public.galeripeta (latest_year);
