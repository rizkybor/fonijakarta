-- =============================================================
-- 6900: Kelas peserta event mengikuti USIA (bukan pilihan bebas)
--  - Kelas peserta = kelas sesuai usianya pada tanggal event, selama kelas itu dibuka.
--    Usia dari tanggal lahir atlet (athlete_profiles) bila tertaut ke atlet; selain itu tahun event − tahun lahir.
--      usia <= 10 -> 10; 11–20 -> kelas genap terdekat ke atas (19 -> 20); 21–34 -> 21; >= 35 -> kelipatan 5 (maks 60).
--  - Bila kelas usianya tidak dibuka, digeser ke kelas dibuka terdekat (aturan 6700: junior naik, master turun/21).
--  - Bila usia tidak diketahui, kelas yang diisi tetap dipakai (tetap dicek terhadap kelas dibuka).
--  Berlaku untuk semua jalur: panitia, impor, pilih atlet, pendaftaran klub, formulir publik.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE OR REPLACE FUNCTION public.age_class(p_gender TEXT, p_age INT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN p_gender NOT IN ('L', 'P') OR p_age IS NULL OR p_age < 4 OR p_age > 110 THEN NULL
        ELSE (CASE WHEN p_gender = 'P' THEN 'W' ELSE 'M' END) || (CASE
            WHEN p_age <= 10 THEN 10
            WHEN p_age <= 20 THEN p_age + (p_age % 2)
            WHEN p_age < 35 THEN 21
            ELSE least(60, (p_age / 5) * 5)
        END)::TEXT
    END;
$$;

CREATE OR REPLACE FUNCTION public.fit_participant_class()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_classes TEXT[]; v_start DATE; v_birth DATE; v_age INT; v_expected TEXT; v_fit TEXT;
BEGIN
    SELECT classes, starts_at INTO v_classes, v_start FROM public.events WHERE id = NEW.event_id;
    v_start := coalesce(v_start, current_date);

    -- Usia pada tanggal event.
    IF NEW.athlete_id IS NOT NULL THEN
        SELECT birth_date INTO v_birth FROM public.athlete_profiles WHERE athlete_id = NEW.athlete_id;
    END IF;
    IF v_birth IS NOT NULL THEN
        v_age := date_part('year', age(v_start, v_birth))::INT;
    ELSIF NEW.birth_year IS NOT NULL THEN
        v_age := EXTRACT(YEAR FROM v_start)::INT - NEW.birth_year;
    END IF;
    v_expected := public.age_class(NEW.gender, v_age);
    IF v_expected IS NOT NULL THEN NEW.class := v_expected; END IF;

    IF NEW.class IS NULL OR v_classes IS NULL OR cardinality(v_classes) = 0 OR NEW.class = ANY (v_classes) THEN
        RETURN NEW;
    END IF;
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
    BEFORE INSERT OR UPDATE OF class, gender, birth_year, athlete_id ON public.event_participants
    FOR EACH ROW EXECUTE FUNCTION public.fit_participant_class();
