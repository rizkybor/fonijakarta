-- =============================================================
-- 2100: Penomoran FIDI per jenis & wilayah
--  Format: FIDI-<A|S>-<kode wilayah>-<5 digit>, mis. FIDI-A-P-00012 (atlet, Jakarta Pusat)
--  Kode wilayah: P Pusat, U Utara, B Barat, S Selatan, T Timur, K Kepulauan Seribu
--  Nomor urut terpisah per (jenis, wilayah) lewat tabel member_counters. Nomor lama (FDKI-...) dibuat ulang.
-- =============================================================

CREATE OR REPLACE FUNCTION public.region_code(p_region TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE p_region
        WHEN 'Jakarta Pusat' THEN 'P' WHEN 'Jakarta Utara' THEN 'U' WHEN 'Jakarta Barat' THEN 'B'
        WHEN 'Jakarta Selatan' THEN 'S' WHEN 'Jakarta Timur' THEN 'T' WHEN 'Kepulauan Seribu' THEN 'K'
        ELSE 'X' END;
$$;

CREATE TABLE IF NOT EXISTS public.member_counters (
    kind   TEXT NOT NULL CHECK (kind IN ('A', 'S')),
    region TEXT NOT NULL,
    last   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (kind, region)
);
ALTER TABLE public.member_counters ENABLE ROW LEVEL SECURITY;   -- hanya diakses lewat fungsi SECURITY DEFINER

CREATE OR REPLACE FUNCTION public.next_member_no(p_kind TEXT, p_region TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_code TEXT := public.region_code(p_region); v_n INTEGER;
BEGIN
    INSERT INTO public.member_counters (kind, region, last) VALUES (p_kind, v_code, 1)
    ON CONFLICT (kind, region) DO UPDATE SET last = public.member_counters.last + 1
    RETURNING last INTO v_n;
    RETURN 'FIDI-' || p_kind || '-' || v_code || '-' || lpad(v_n::TEXT, 5, '0');
END;
$$;
REVOKE ALL ON FUNCTION public.next_member_no(text, text) FROM public;

CREATE OR REPLACE FUNCTION public.set_member_no()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_region TEXT;
BEGIN
    IF NEW.member_no IS NULL THEN
        IF TG_TABLE_NAME = 'athletes' THEN
            SELECT k.region INTO v_region FROM public.klub k WHERE k.id = NEW.klub_id;
            NEW.member_no := public.next_member_no('A', v_region);
        ELSE
            NEW.member_no := public.next_member_no('S', NEW.region);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Buat ulang nomor lama (format FDKI-...) atau yang kosong, urut tanggal dibuat per wilayah
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT a.id, k.region FROM public.athletes a JOIN public.klub k ON k.id = a.klub_id
           WHERE a.member_no IS NULL OR a.member_no NOT LIKE 'FIDI-%' ORDER BY a.created_at, a.id LOOP
    UPDATE public.athletes SET member_no = public.next_member_no('A', r.region) WHERE id = r.id;
  END LOOP;
  FOR r IN SELECT id, region FROM public.sdm_tersertifikasi
           WHERE member_no IS NULL OR member_no NOT LIKE 'FIDI-%' ORDER BY created_at, id LOOP
    UPDATE public.sdm_tersertifikasi SET member_no = public.next_member_no('S', r.region) WHERE id = r.id;
  END LOOP;
END $$;
DROP SEQUENCE IF EXISTS public.athlete_member_seq;
DROP SEQUENCE IF EXISTS public.sdm_member_seq;
