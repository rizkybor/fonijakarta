-- =============================================================
-- 3200: IOF ID atlet (opsional)
--  - athletes.iof_id: nomor atlet IOF (angka, publik), unik bila diisi
--    Profil: https://ranking.orienteering.org/PersonView?person=<iof_id>&ohow=FS
--  - athlete_recap menyertakan iof_id
--  - review_change_request: pengajuan atlet dari akun klub membawa iof_id
--  - PEMULIHAN: menulis ulang objek yang juga didefinisikan migrasi 1900, dengan versi terbarunya
--    (view athlete_recap versi 2000+, can_edit_athlete versi 2400, review_change_request versi 2900+),
--    sehingga aman bila migrasi 1900 pernah dijalankan ulang. Migrasi lama JANGAN dijalankan ulang.
-- =============================================================
ALTER TABLE public.athletes ADD COLUMN IF NOT EXISTS iof_id TEXT;
DO $$ BEGIN
  ALTER TABLE public.athletes ADD CONSTRAINT athletes_iof_id_check CHECK (iof_id ~ '^[0-9]{1,10}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS athletes_iof_id_key ON public.athletes (iof_id) WHERE iof_id IS NOT NULL;
COMMENT ON COLUMN public.athletes.iof_id IS 'IOF ID atlet (International Orienteering Federation), opsional, unik.';

-- Rekap atlet + iof_id ---------------------------------------------------------
DROP VIEW IF EXISTS public.athlete_recap;
CREATE VIEW public.athlete_recap AS
SELECT
    a.id, a.member_no, a.iof_id, a.name, a.gender, a.class, a.photo, a.status, a.klub_id, a.created_at, a.updated_at, a.created_by, a.updated_by,
    k.name AS klub_name, k.region, k.registered AS klub_registered,
    CASE WHEN v.ok THEN p.birth_date END AS birth_date, CASE WHEN v.ok THEN p.birth_place END AS birth_place,
    CASE WHEN v.ok THEN p.phone END AS phone, CASE WHEN v.ok THEN p.email END AS email, CASE WHEN v.ok THEN p.address END AS address,
    CASE WHEN v.ok THEN p.joined_at END AS joined_at, CASE WHEN v.ok THEN p.si_card END AS si_card, CASE WHEN v.ok THEN p.notes END AS notes,
    CASE WHEN v.ok AND p.birth_date IS NOT NULL THEN EXTRACT(YEAR FROM age(current_date, p.birth_date))::INT END AS age,
    COALESCE((SELECT jsonb_object_agg(ap.system_id, ap.points) FROM public.athlete_points ap WHERE ap.athlete_id = a.id), '{}'::jsonb) AS points,
    COALESCE((SELECT sum(ap.points) FROM public.athlete_points ap JOIN public.point_systems s ON s.id = ap.system_id WHERE ap.athlete_id = a.id AND s.is_active), 0)::INT AS points_total,
    (SELECT count(DISTINCT da.delegation_id) FROM public.delegation_athletes da WHERE da.athlete_id = a.id)::INT AS delegation_count,
    (SELECT min(da.result_rank) FROM public.delegation_athletes da WHERE da.athlete_id = a.id AND da.result_status = 'finish') AS best_rank,
    (SELECT max(d.starts_at) FROM public.delegation_athletes da JOIN public.delegations d ON d.id = da.delegation_id WHERE da.athlete_id = a.id) AS last_delegation_at
FROM public.athletes a
JOIN public.klub k ON k.id = a.klub_id
LEFT JOIN public.athlete_profiles p ON p.athlete_id = a.id
CROSS JOIN LATERAL (SELECT public.can_view_athlete(a.id) AS ok) v;
DO $$ BEGIN
  EXECUTE 'ALTER VIEW public.athlete_recap SET (security_invoker = true)';
EXCEPTION WHEN OTHERS THEN NULL; END $$;
REVOKE ALL ON public.athlete_recap FROM public, anon;
GRANT SELECT ON public.athlete_recap TO authenticated;

-- Pemulihan can_edit_athlete versi 2400 (cabang hanya atlet yang dibuatnya) -------
CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('klub.manage') AND (
        public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = p_athlete_id AND public.cabang_manages_klub(a.klub_id) AND public.owns_row(a.created_by))
    );
$$;

-- Persetujuan pengajuan + iof_id (versi 2900: profil & pengurus klub) ------------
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
                PERFORM public.apply_klub_profile(cr.klub_id, p);
            WHEN 'athlete_create' THEN
                INSERT INTO public.athletes (klub_id, name, gender, class, photo, status, iof_id)
                VALUES (cr.klub_id, p->>'name', p->>'gender', p->>'class', NULLIF(p->>'photo', ''), COALESCE(NULLIF(p->>'status', ''), 'active'), NULLIF(p->>'iof_id', ''))
                RETURNING id INTO aid;
                PERFORM public.apply_athlete_points(aid, p->'points');
                PERFORM public.apply_athlete_profile(aid, p->'profile');
            WHEN 'athlete_update' THEN
                UPDATE public.athletes
                SET name = COALESCE(p->>'name', name), gender = COALESCE(p->>'gender', gender), class = COALESCE(p->>'class', class),
                    photo = CASE WHEN p ? 'photo' THEN NULLIF(p->>'photo', '') ELSE photo END,
                    status = COALESCE(NULLIF(p->>'status', ''), status),
                    iof_id = CASE WHEN p ? 'iof_id' THEN NULLIF(p->>'iof_id', '') ELSE iof_id END
                WHERE id = cr.target_id AND klub_id = cr.klub_id;
                PERFORM public.apply_athlete_points(cr.target_id, p->'points');
                PERFORM public.apply_athlete_profile(cr.target_id, p->'profile');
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
