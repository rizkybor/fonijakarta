-- =============================================================
-- 6300: Ganti kelas atlet oleh pengurus berjenjang
--  - Pengcab boleh MENGGANTI KELAS atlet di klub wilayahnya (termasuk atlet yang tidak ia input),
--    tanpa membuka hak ubah data lain (can_edit_athlete versi 2400 tetap: cabang hanya atlet buatannya).
--  - Pengprov (my_region() NULL) boleh untuk semua atlet.
--  - Validasi: format M/W + 2 digit, huruf kelas sesuai jenis kelamin (L→M, P→W).
--  - Aturan usia vs kelas diperiksa di aplikasi (src/lib/athleteClass.ts).
--  Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE OR REPLACE FUNCTION public.set_athlete_class(p_athlete_id UUID, p_class TEXT)
RETURNS public.athletes
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    a   public.athletes;
    cls TEXT := upper(btrim(coalesce(p_class, '')));
BEGIN
    SELECT * INTO a FROM public.athletes WHERE id = p_athlete_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Atlet tidak ditemukan.'; END IF;

    IF NOT (public.has_permission('klub.manage')
            AND (public.my_region() IS NULL OR public.cabang_manages_klub(a.klub_id))) THEN
        RAISE EXCEPTION 'Tidak berwenang mengganti kelas atlet ini.' USING ERRCODE = '42501';
    END IF;

    IF cls !~ '^[MW][0-9]{2}$' THEN RAISE EXCEPTION 'Format kelas tidak valid: %', cls; END IF;
    IF (a.gender = 'L' AND left(cls, 1) <> 'M') OR (a.gender = 'P' AND left(cls, 1) <> 'W') THEN
        RAISE EXCEPTION 'Kelas % tidak sesuai jenis kelamin atlet.', cls;
    END IF;

    UPDATE public.athletes SET class = cls WHERE id = p_athlete_id RETURNING * INTO a;
    RETURN a;
END;
$$;
REVOKE ALL ON FUNCTION public.set_athlete_class(UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_athlete_class(UUID, TEXT) TO authenticated;
