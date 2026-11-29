-- =============================================================
-- 1400: Foto atlet
--  - kolom athletes.photo (URL publik di bucket media, folder klub/)
--  - review_change_request: athlete_create/update membawa photo
-- =============================================================
ALTER TABLE public.athletes ADD COLUMN IF NOT EXISTS photo TEXT;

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
                    logo   = CASE WHEN p ? 'logo'   THEN NULLIF(p->>'logo', '')   ELSE logo   END,
                    banner = CASE WHEN p ? 'banner' THEN NULLIF(p->>'banner', '') ELSE banner END
                WHERE id = cr.klub_id;
            WHEN 'athlete_create' THEN
                INSERT INTO public.athletes (klub_id, name, gender, class, photo)
                VALUES (cr.klub_id, p->>'name', p->>'gender', p->>'class', NULLIF(p->>'photo', ''))
                RETURNING id INTO aid;
                PERFORM public.apply_athlete_points(aid, p->'points');
            WHEN 'athlete_update' THEN
                UPDATE public.athletes
                SET name   = COALESCE(p->>'name', name),
                    gender = COALESCE(p->>'gender', gender),
                    class  = COALESCE(p->>'class', class),
                    photo  = CASE WHEN p ? 'photo' THEN NULLIF(p->>'photo', '') ELSE photo END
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
