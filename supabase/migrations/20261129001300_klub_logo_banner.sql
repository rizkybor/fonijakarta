-- =============================================================
-- 1300: Logo & banner klub
--  - kolom klub.logo dan klub.banner (URL publik di bucket media, folder klub/)
--  - review_change_request: klub_update boleh membawa logo/banner
-- =============================================================
ALTER TABLE public.klub
    ADD COLUMN IF NOT EXISTS logo   TEXT,
    ADD COLUMN IF NOT EXISTS banner TEXT;

CREATE OR REPLACE FUNCTION public.review_change_request(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS public.change_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    cr  public.change_requests;
    p   JSONB;
    aid UUID;
BEGIN
    SELECT * INTO cr FROM public.change_requests WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pengajuan tidak ditemukan'; END IF;
    IF cr.status <> 'pending' THEN RAISE EXCEPTION 'Pengajuan sudah ditinjau'; END IF;
    IF NOT (public.is_admin() OR public.cabang_manages_klub(cr.klub_id)) THEN
        RAISE EXCEPTION 'Tidak berwenang meninjau pengajuan ini';
    END IF;

    IF p_approve THEN
        p := cr.payload;
        CASE cr.type
            WHEN 'klub_update' THEN
                UPDATE public.klub
                SET name   = COALESCE(NULLIF(p->>'name', ''), name),
                    -- kunci ada di payload -> terapkan (string kosong = hapus); tidak ada -> biarkan
                    logo   = CASE WHEN p ? 'logo'   THEN NULLIF(p->>'logo', '')   ELSE logo   END,
                    banner = CASE WHEN p ? 'banner' THEN NULLIF(p->>'banner', '') ELSE banner END
                WHERE id = cr.klub_id;
            WHEN 'athlete_create' THEN
                INSERT INTO public.athletes (klub_id, name, gender, class)
                VALUES (cr.klub_id, p->>'name', p->>'gender', p->>'class')
                RETURNING id INTO aid;
                PERFORM public.apply_athlete_points(aid, p->'points');
            WHEN 'athlete_update' THEN
                UPDATE public.athletes
                SET name = COALESCE(p->>'name', name), gender = COALESCE(p->>'gender', gender), class = COALESCE(p->>'class', class)
                WHERE id = cr.target_id AND klub_id = cr.klub_id;
                PERFORM public.apply_athlete_points(cr.target_id, p->'points');
            WHEN 'athlete_delete' THEN
                DELETE FROM public.athletes WHERE id = cr.target_id AND klub_id = cr.klub_id;
        END CASE;
    END IF;

    UPDATE public.change_requests
    SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
        reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
    WHERE id = p_id RETURNING * INTO cr;
    RETURN cr;
END;
$$;
