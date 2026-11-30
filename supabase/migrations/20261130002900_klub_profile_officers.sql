-- =============================================================
-- 2900: Profil klub lengkap + susunan pengurus klub
--  Kolom publik di klub (opsional): tanggal berdiri, alamat sekretariat, nomor kontak, email resmi,
--    media sosial (instagram, tiktok, facebook, youtube, website), periode kepengurusan,
--    nama ketua/sekretaris/bendahara.
--  Nomor WhatsApp pengurus disimpan TERPISAH di klub_private (tabel klub dibaca publik):
--    hanya Pengurus Provinsi, Pengurus Cabang wilayahnya, dan akun klub itu sendiri yang bisa membaca.
--  review_change_request (klub_update) menerapkan semua field baru dari pengajuan akun klub.
-- =============================================================
ALTER TABLE public.klub
    ADD COLUMN IF NOT EXISTS founded_at           DATE,
    ADD COLUMN IF NOT EXISTS address              TEXT,
    ADD COLUMN IF NOT EXISTS phone                TEXT,
    ADD COLUMN IF NOT EXISTS email                TEXT,
    ADD COLUMN IF NOT EXISTS instagram            TEXT,
    ADD COLUMN IF NOT EXISTS tiktok               TEXT,
    ADD COLUMN IF NOT EXISTS facebook             TEXT,
    ADD COLUMN IF NOT EXISTS youtube              TEXT,
    ADD COLUMN IF NOT EXISTS website              TEXT,
    ADD COLUMN IF NOT EXISTS officer_period_start INTEGER,
    ADD COLUMN IF NOT EXISTS officer_period_end   INTEGER,
    ADD COLUMN IF NOT EXISTS chair_name           TEXT,
    ADD COLUMN IF NOT EXISTS secretary_name       TEXT,
    ADD COLUMN IF NOT EXISTS treasurer_name       TEXT;
DO $$ BEGIN
  ALTER TABLE public.klub ADD CONSTRAINT klub_officer_period_check
    CHECK (officer_period_start IS NULL OR officer_period_end IS NULL OR officer_period_end >= officer_period_start);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.klub_private (
    klub_id         UUID PRIMARY KEY REFERENCES public.klub (id) ON DELETE CASCADE,
    chair_phone     TEXT,
    secretary_phone TEXT,
    treasurer_phone TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by      UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by      UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.klub_private;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.klub_private FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.klub_private;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.klub_private FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.klub_private;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.klub_private FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.klub_private ENABLE ROW LEVEL SECURITY;

-- Siapa boleh melihat kontak pribadi pengurus klub
CREATE OR REPLACE FUNCTION public.can_view_klub_private(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR public.cabang_manages_klub(p_klub_id) OR p_klub_id = public.my_klub_id();
$$;
-- Siapa boleh mengubahnya: sama dengan yang boleh mengubah profil klub (cabang: wilayahnya + klub buatannya)
CREATE OR REPLACE FUNCTION public.can_edit_klub(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('klub.manage') AND (
        public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.klub k WHERE k.id = p_klub_id AND k.region = public.my_region() AND public.owns_row(k.created_by))
    );
$$;
REVOKE ALL ON FUNCTION public.can_view_klub_private(uuid) FROM public;
REVOKE ALL ON FUNCTION public.can_edit_klub(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.can_view_klub_private(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_klub(uuid) TO authenticated;

DROP POLICY IF EXISTS "lihat klub_private berjenjang" ON public.klub_private;
CREATE POLICY "lihat klub_private berjenjang" ON public.klub_private FOR SELECT TO authenticated USING (public.can_view_klub_private(klub_id));
DROP POLICY IF EXISTS "kelola klub_private" ON public.klub_private;
CREATE POLICY "kelola klub_private" ON public.klub_private FOR ALL TO authenticated
    USING (public.can_edit_klub(klub_id)) WITH CHECK (public.can_edit_klub(klub_id));

-- Terapkan profil klub dari payload pengajuan akun klub (hanya kunci yang ada di payload)
CREATE OR REPLACE FUNCTION public.apply_klub_profile(p_klub_id UUID, p JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pr JSONB := p->'private';
BEGIN
    UPDATE public.klub SET
        name   = COALESCE(NULLIF(p->>'name', ''), name),
        logo   = CASE WHEN p ? 'logo' THEN NULLIF(p->>'logo', '') ELSE logo END,
        banner = CASE WHEN p ? 'banner' THEN NULLIF(p->>'banner', '') ELSE banner END,
        founded_at = CASE WHEN p ? 'founded_at' THEN NULLIF(p->>'founded_at', '')::DATE ELSE founded_at END,
        address    = CASE WHEN p ? 'address' THEN NULLIF(p->>'address', '') ELSE address END,
        phone      = CASE WHEN p ? 'phone' THEN NULLIF(p->>'phone', '') ELSE phone END,
        email      = CASE WHEN p ? 'email' THEN NULLIF(p->>'email', '') ELSE email END,
        instagram  = CASE WHEN p ? 'instagram' THEN NULLIF(p->>'instagram', '') ELSE instagram END,
        tiktok     = CASE WHEN p ? 'tiktok' THEN NULLIF(p->>'tiktok', '') ELSE tiktok END,
        facebook   = CASE WHEN p ? 'facebook' THEN NULLIF(p->>'facebook', '') ELSE facebook END,
        youtube    = CASE WHEN p ? 'youtube' THEN NULLIF(p->>'youtube', '') ELSE youtube END,
        website    = CASE WHEN p ? 'website' THEN NULLIF(p->>'website', '') ELSE website END,
        officer_period_start = CASE WHEN p ? 'officer_period_start' THEN NULLIF(p->>'officer_period_start', '')::INT ELSE officer_period_start END,
        officer_period_end   = CASE WHEN p ? 'officer_period_end' THEN NULLIF(p->>'officer_period_end', '')::INT ELSE officer_period_end END,
        chair_name     = CASE WHEN p ? 'chair_name' THEN NULLIF(p->>'chair_name', '') ELSE chair_name END,
        secretary_name = CASE WHEN p ? 'secretary_name' THEN NULLIF(p->>'secretary_name', '') ELSE secretary_name END,
        treasurer_name = CASE WHEN p ? 'treasurer_name' THEN NULLIF(p->>'treasurer_name', '') ELSE treasurer_name END
    WHERE id = p_klub_id;
    IF pr IS NOT NULL AND jsonb_typeof(pr) = 'object' THEN
        INSERT INTO public.klub_private (klub_id, chair_phone, secretary_phone, treasurer_phone)
        VALUES (p_klub_id, NULLIF(pr->>'chair_phone', ''), NULLIF(pr->>'secretary_phone', ''), NULLIF(pr->>'treasurer_phone', ''))
        ON CONFLICT (klub_id) DO UPDATE SET chair_phone = EXCLUDED.chair_phone, secretary_phone = EXCLUDED.secretary_phone, treasurer_phone = EXCLUDED.treasurer_phone;
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_klub_profile(uuid, jsonb) FROM public;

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
