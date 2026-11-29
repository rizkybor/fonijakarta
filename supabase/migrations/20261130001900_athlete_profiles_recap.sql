-- =============================================================
-- 1900: Rekap atlet (akses berjenjang) + data diri atlet
--  - athletes.status (active/inactive)
--  - athlete_profiles: data pribadi (tgl lahir, kontak, alamat, SI card) TERPISAH dari athletes
--    karena athletes dibaca publik; profil hanya untuk provinsi, cabang wilayahnya, dan klub pemilik
--  - view athlete_recap (security_invoker): baris rekap siap filter/sort lewat PostgREST
--  - hak baru: atlet.view (bawaan: admin, cabang, klub = true)
--  - review_change_request: menerapkan photo, status, dan profile dari payload klub
-- =============================================================

ALTER TABLE public.athletes ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
DO $$ BEGIN
  ALTER TABLE public.athletes ADD CONSTRAINT athletes_status_check CHECK (status IN ('active', 'inactive'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.athlete_profiles (
    athlete_id  UUID PRIMARY KEY REFERENCES public.athletes (id) ON DELETE CASCADE,
    birth_date  DATE,
    birth_place TEXT,
    phone       TEXT,
    email       TEXT,
    address     TEXT,
    joined_at   DATE,                 -- bergabung dengan klub
    si_card     TEXT,                 -- nomor SPORTident
    notes       TEXT,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.athlete_profiles;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.athlete_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_log_activity ON public.athlete_profiles;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.athlete_profiles FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.athlete_profiles ENABLE ROW LEVEL SECURITY;

-- Siapa boleh melihat data pribadi atlet: provinsi, cabang wilayahnya, klub pemilik
CREATE OR REPLACE FUNCTION public.can_view_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public.athletes a
        WHERE a.id = p_athlete_id AND (public.cabang_manages_klub(a.klub_id) OR a.klub_id = public.my_klub_id())
    );
$$;
REVOKE ALL ON FUNCTION public.can_view_athlete(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.can_view_athlete(uuid) TO authenticated;

DROP POLICY IF EXISTS "lihat profil atlet berjenjang" ON public.athlete_profiles;
CREATE POLICY "lihat profil atlet berjenjang" ON public.athlete_profiles FOR SELECT TO authenticated USING (public.can_view_athlete(athlete_id));
DROP POLICY IF EXISTS "kelola profil atlet" ON public.athlete_profiles;
CREATE POLICY "kelola profil atlet" ON public.athlete_profiles FOR ALL TO authenticated
    USING (public.can_edit_athlete(athlete_id)) WITH CHECK (public.can_edit_athlete(athlete_id));

-- Hak baru
INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','atlet.view',true), ('cabang','atlet.view',true), ('klub','atlet.view',true)
ON CONFLICT (role, key) DO NOTHING;

-- Pengelola atlet (perbaikan 1800): hak klub.manage, cabang tetap terbatas wilayahnya
CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('klub.manage') AND (
        public.my_region() IS NULL OR EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = p_athlete_id AND public.cabang_manages_klub(a.klub_id))
    );
$$;

-- View rekap. Kolom data pribadi hanya terisi bila can_view_athlete(); tidak bergantung pada security_invoker.
DROP VIEW IF EXISTS public.athlete_recap;
CREATE VIEW public.athlete_recap AS
SELECT
    a.id, a.name, a.gender, a.class, a.photo, a.status, a.klub_id, a.created_at, a.updated_at,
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
  EXECUTE 'ALTER VIEW public.athlete_recap SET (security_invoker = true)';   -- PG15+ (Supabase); diabaikan di versi lama
EXCEPTION WHEN OTHERS THEN NULL; END $$;
REVOKE ALL ON public.athlete_recap FROM public, anon;
GRANT SELECT ON public.athlete_recap TO authenticated;

-- Klub: klub pemilik boleh membaca riwayat delegasi atletnya (untuk detail atlet)
DROP POLICY IF EXISTS "klub baca delegation_athletes" ON public.delegation_athletes;
CREATE POLICY "klub baca delegation_athletes" ON public.delegation_athletes FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = athlete_id AND a.klub_id = public.my_klub_id()));
DROP POLICY IF EXISTS "klub baca delegations" ON public.delegations;
CREATE POLICY "klub baca delegations" ON public.delegations FOR SELECT TO authenticated
    USING (public.my_klub_id() IS NOT NULL AND public.has_permission('delegasi.view'));
DROP POLICY IF EXISTS "klub baca delegation_categories" ON public.delegation_categories;
CREATE POLICY "klub baca delegation_categories" ON public.delegation_categories FOR SELECT TO authenticated
    USING (public.my_klub_id() IS NOT NULL AND public.has_permission('delegasi.view'));

-- Terapkan profil dari JSON (dipakai review_change_request)
CREATE OR REPLACE FUNCTION public.apply_athlete_profile(p_athlete_id UUID, p_profile JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF p_profile IS NULL OR jsonb_typeof(p_profile) <> 'object' THEN RETURN; END IF;
    INSERT INTO public.athlete_profiles (athlete_id, birth_date, birth_place, phone, email, address, joined_at, si_card, notes)
    VALUES (p_athlete_id,
        NULLIF(p_profile->>'birth_date', '')::DATE, NULLIF(p_profile->>'birth_place', ''), NULLIF(p_profile->>'phone', ''),
        NULLIF(p_profile->>'email', ''), NULLIF(p_profile->>'address', ''), NULLIF(p_profile->>'joined_at', '')::DATE,
        NULLIF(p_profile->>'si_card', ''), NULLIF(p_profile->>'notes', ''))
    ON CONFLICT (athlete_id) DO UPDATE SET
        birth_date = EXCLUDED.birth_date, birth_place = EXCLUDED.birth_place, phone = EXCLUDED.phone, email = EXCLUDED.email,
        address = EXCLUDED.address, joined_at = EXCLUDED.joined_at, si_card = EXCLUDED.si_card, notes = EXCLUDED.notes;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_athlete_profile(uuid, jsonb) FROM public;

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
                UPDATE public.klub SET name = COALESCE(p->>'name', name),
                    logo = CASE WHEN p ? 'logo' THEN NULLIF(p->>'logo', '') ELSE logo END,
                    banner = CASE WHEN p ? 'banner' THEN NULLIF(p->>'banner', '') ELSE banner END
                WHERE id = cr.klub_id;
            WHEN 'athlete_create' THEN
                INSERT INTO public.athletes (klub_id, name, gender, class, photo, status)
                VALUES (cr.klub_id, p->>'name', p->>'gender', p->>'class', NULLIF(p->>'photo', ''), COALESCE(NULLIF(p->>'status', ''), 'active'))
                RETURNING id INTO aid;
                PERFORM public.apply_athlete_points(aid, p->'points');
                PERFORM public.apply_athlete_profile(aid, p->'profile');
            WHEN 'athlete_update' THEN
                UPDATE public.athletes
                SET name = COALESCE(p->>'name', name), gender = COALESCE(p->>'gender', gender), class = COALESCE(p->>'class', class),
                    photo = CASE WHEN p ? 'photo' THEN NULLIF(p->>'photo', '') ELSE photo END,
                    status = COALESCE(NULLIF(p->>'status', ''), status)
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
