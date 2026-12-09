-- =============================================================
-- 7000: Peserta boleh NAIK kelas, tidak boleh TURUN di bawah usianya (menyempurnakan 6900)
--  - Kelas kosong -> kelas sesuai usia pada tanggal event.
--  - Kelas yang dipilih tetap dipakai bila sah untuk usianya:
--      junior (10–20): usia <= angka kelas (usia 20 boleh M20/M21, tidak boleh M18);
--      21: semua usia; master (35+): usia >= angka kelas (usia 41 boleh M40/M35/M21, tidak boleh M45).
--  - Kelas di bawah usia otomatis diganti kelas sesuai usia.
--  - Bila kelasnya tidak dibuka: digeser ke kelas dibuka terdekat (6700); bila tetap tidak ada, dari kelas usianya.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE OR REPLACE FUNCTION public.class_allowed_for_age(p_class TEXT, p_age INT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN p_class IS NULL OR p_class !~ '^[MW][0-9]{2}$' THEN FALSE
        WHEN p_age IS NULL THEN TRUE
        WHEN substr(p_class, 2)::INT = 21 THEN TRUE
        WHEN substr(p_class, 2)::INT <= 20 THEN p_age <= substr(p_class, 2)::INT
        ELSE p_age >= substr(p_class, 2)::INT
    END;
$$;

CREATE OR REPLACE FUNCTION public.fit_participant_class()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_classes TEXT[]; v_start DATE; v_birth DATE; v_age INT; v_ageclass TEXT; v_fit TEXT;
BEGIN
    SELECT classes, starts_at INTO v_classes, v_start FROM public.events WHERE id = NEW.event_id;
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
