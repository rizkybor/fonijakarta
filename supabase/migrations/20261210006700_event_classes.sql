-- =============================================================
-- 6700: Kelas yang dibuka per event
--  - events.classes: daftar kelas yang dilombakan (mis. {M18,W18,M20,W20,M21,W21}).
--    NULL / kosong = semua kelas dibuka (perilaku lama).
--  - Peserta dengan kelas yang tidak dibuka dipindah otomatis ke kelas dibuka terdekat yang sah:
--      junior (<= 20) naik ke kelas junior dibuka terdekat, lalu 21 (M14 -> M18);
--      master (35+) turun ke kelas master dibuka terdekat, lalu 21 (M45 -> M21);
--      bila tidak ada pengganti, penyimpanan ditolak.
--    Berlaku untuk semua jalur (panitia, impor, pendaftaran klub, formulir publik).
--  - Kelas di data atlet klub TIDAK diubah.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS classes TEXT[];
COMMENT ON COLUMN public.events.classes IS 'Kelas yang dibuka di event ini; NULL/kosong = semua kelas.';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_classes_valid') THEN
        ALTER TABLE public.events ADD CONSTRAINT events_classes_valid CHECK (
            classes IS NULL OR classes <@ ARRAY[
                'M10','M12','M14','M16','M18','M20','M21','M35','M40','M45','M50','M55','M60',
                'W10','W12','W14','W16','W18','W20','W21','W35','W40','W45','W50','W55','W60'
            ]::TEXT[]
        );
    END IF;
END $$;

-- Kelas pengganti (NULL = tidak ada). p_classes kosong/NULL = tidak dibatasi.
CREATE OR REPLACE FUNCTION public.event_fit_class(p_class TEXT, p_classes TEXT[])
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_sex TEXT; v_n INT; v_pick INT;
BEGIN
    IF p_class IS NULL OR p_classes IS NULL OR cardinality(p_classes) = 0 OR p_class = ANY (p_classes) THEN
        RETURN p_class;
    END IF;
    IF p_class !~ '^[MW][0-9]{2}$' THEN RETURN NULL; END IF;
    v_sex := left(p_class, 1);
    v_n := substr(p_class, 2)::INT;
    IF v_n <= 20 THEN
        SELECT min(substr(c, 2)::INT) INTO v_pick FROM unnest(p_classes) c
         WHERE left(c, 1) = v_sex AND c ~ '^[MW][0-9]{2}$' AND substr(c, 2)::INT > v_n AND substr(c, 2)::INT <= 21;
    ELSIF v_n >= 35 THEN
        SELECT max(substr(c, 2)::INT) INTO v_pick FROM unnest(p_classes) c
         WHERE left(c, 1) = v_sex AND c ~ '^[MW][0-9]{2}$' AND substr(c, 2)::INT >= 35 AND substr(c, 2)::INT < v_n;
        IF v_pick IS NULL AND (v_sex || '21') = ANY (p_classes) THEN v_pick := 21; END IF;
    END IF;
    RETURN CASE WHEN v_pick IS NULL THEN NULL ELSE v_sex || v_pick::TEXT END;
END;
$$;

CREATE OR REPLACE FUNCTION public.fit_participant_class()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_classes TEXT[]; v_fit TEXT;
BEGIN
    IF NEW.class IS NULL THEN RETURN NEW; END IF;
    -- Ubahan tanpa mengganti kelas (mis. status hadir) tidak menyentuh kelas lama.
    IF TG_OP = 'UPDATE' AND NEW.class IS NOT DISTINCT FROM OLD.class THEN RETURN NEW; END IF;
    SELECT classes INTO v_classes FROM public.events WHERE id = NEW.event_id;
    IF v_classes IS NULL OR cardinality(v_classes) = 0 OR NEW.class = ANY (v_classes) THEN RETURN NEW; END IF;
    v_fit := public.event_fit_class(NEW.class, v_classes);
    IF v_fit IS NULL THEN
        RAISE EXCEPTION 'Kelas % tidak dibuka di event ini (%).', NEW.class, NEW.name USING ERRCODE = 'check_violation';
    END IF;
    NEW.class := v_fit;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_fit_participant_class ON public.event_participants;
CREATE TRIGGER trg_fit_participant_class
    BEFORE INSERT OR UPDATE OF class ON public.event_participants
    FOR EACH ROW EXECUTE FUNCTION public.fit_participant_class();
