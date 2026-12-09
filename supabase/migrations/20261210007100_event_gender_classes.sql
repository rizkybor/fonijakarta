-- =============================================================
-- 7100: Event berkelas gender saja (Men & Women), tanpa kelompok usia
--  - events.classes boleh berisi 'Men' dan/atau 'Women' (mode gender; tidak dicampur kelas usia).
--  - Mode gender: kelas peserta = 'Men' (putra) / 'Women' (putri), usia tidak dipakai.
--    Bila kelas untuk jenis kelaminnya tidak dibuka (mis. hanya Men), penyimpanan ditolak.
--  - Kelas usia (M10…M60 / W10…W60) tetap seperti 6700–7000.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_classes_valid;
ALTER TABLE public.events ADD CONSTRAINT events_classes_valid CHECK (
    classes IS NULL OR classes <@ ARRAY[
        'M10','M12','M14','M16','M18','M20','M21','M35','M40','M45','M50','M55','M60',
        'W10','W12','W14','W16','W18','W20','W21','W35','W40','W45','W50','W55','W60',
        'Men','Women'
    ]::TEXT[]
);

-- Mode gender: daftar kelas hanya berisi Men/Women.
CREATE OR REPLACE FUNCTION public.event_gender_mode(p_classes TEXT[])
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
    SELECT coalesce(p_classes && ARRAY['Men','Women']::TEXT[], FALSE);
$$;

CREATE OR REPLACE FUNCTION public.fit_participant_class()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_classes TEXT[]; v_start DATE; v_birth DATE; v_age INT; v_ageclass TEXT; v_fit TEXT;
BEGIN
    SELECT classes, starts_at INTO v_classes, v_start FROM public.events WHERE id = NEW.event_id;

    -- Mode gender (Men & Women): kelas dari jenis kelamin saja.
    IF public.event_gender_mode(v_classes) THEN
        NEW.class := CASE NEW.gender WHEN 'L' THEN 'Men' WHEN 'P' THEN 'Women' END;
        IF NEW.class IS NULL OR NOT (NEW.class = ANY (v_classes)) THEN
            RAISE EXCEPTION 'Kelas % tidak dibuka di event ini (%).', coalesce(NEW.class, '?'), NEW.name USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
    END IF;

    v_start := coalesce(v_start, current_date);
    IF NEW.athlete_id IS NOT NULL THEN
        SELECT birth_date INTO v_birth FROM public.athlete_profiles WHERE athlete_id = NEW.athlete_id;
    END IF;
    IF v_birth IS NOT NULL THEN
        v_age := date_part('year', age(v_start, v_birth))::INT;
    ELSIF NEW.birth_year IS NOT NULL THEN
        v_age := EXTRACT(YEAR FROM v_start)::INT - NEW.birth_year;
    END IF;
    v_ageclass := public.age_class(NEW.gender, v_age);

    -- Kelas kosong, beda jenis kelamin, atau di bawah usia -> kelas sesuai usia.
    IF v_ageclass IS NOT NULL AND (NEW.class IS NULL OR left(NEW.class, 1) <> left(v_ageclass, 1)
                                   OR NOT public.class_allowed_for_age(NEW.class, v_age)) THEN
        NEW.class := v_ageclass;
    END IF;

    IF NEW.class IS NULL OR v_classes IS NULL OR cardinality(v_classes) = 0 OR NEW.class = ANY (v_classes) THEN
        RETURN NEW;
    END IF;
    v_fit := public.event_fit_class(NEW.class, v_classes);
    IF v_fit IS NULL AND v_ageclass IS NOT NULL THEN v_fit := public.event_fit_class(v_ageclass, v_classes); END IF;
    IF v_fit IS NULL THEN
        RAISE EXCEPTION 'Kelas % tidak dibuka di event ini (%).', NEW.class, NEW.name USING ERRCODE = 'check_violation';
    END IF;
    NEW.class := v_fit;
    RETURN NEW;
END;
$$;
