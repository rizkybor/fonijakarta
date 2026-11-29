-- =============================================================
-- 1100: Sistem poin atlet yang dapat dikonfigurasi
--  - point_systems : daftar sistem (NRE, WRE, atau buatan Pengurus Provinsi),
--                    bisa dinonaktifkan tanpa menghapus data
--  - athlete_points: nilai poin per atlet per sistem
--  Kolom athletes.nre / athletes.wre menjadi legacy (dimigrasikan, tidak dipakai lagi).
-- =============================================================

CREATE TABLE IF NOT EXISTS public.point_systems (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code        TEXT NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_]{2,20}$'),
    name        TEXT NOT NULL,                 -- label pendek di tabel, mis. "NRE"
    description TEXT,                          -- mis. "National Ranking Event"
    is_active   BOOLEAN NOT NULL DEFAULT true,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.athlete_points (
    athlete_id UUID NOT NULL REFERENCES public.athletes (id) ON DELETE CASCADE,
    system_id  UUID NOT NULL REFERENCES public.point_systems (id) ON DELETE CASCADE,
    points     INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (athlete_id, system_id)
);
CREATE INDEX IF NOT EXISTS athlete_points_system_idx ON public.athlete_points (system_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.point_systems;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.point_systems FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.athlete_points;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.athlete_points FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed dua sistem bawaan
INSERT INTO public.point_systems (code, name, description, sort_order) VALUES
  ('nre', 'NRE', 'National Ranking Event', 1),
  ('wre', 'WRE', 'World Ranking Event', 2)
ON CONFLICT (code) DO NOTHING;

-- Migrasi nilai lama (hanya yang > 0, hanya sekali)
INSERT INTO public.athlete_points (athlete_id, system_id, points)
SELECT a.id, s.id, a.nre FROM public.athletes a JOIN public.point_systems s ON s.code = 'nre'
WHERE COALESCE(a.nre, 0) > 0
ON CONFLICT DO NOTHING;
INSERT INTO public.athlete_points (athlete_id, system_id, points)
SELECT a.id, s.id, a.wre FROM public.athletes a JOIN public.point_systems s ON s.code = 'wre'
WHERE COALESCE(a.wre, 0) > 0
ON CONFLICT DO NOTHING;

-- RLS
ALTER TABLE public.point_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_points ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Izinkan semua orang membaca point_systems" ON public.point_systems;
CREATE POLICY "Izinkan semua orang membaca point_systems" ON public.point_systems FOR SELECT USING (true);
DROP POLICY IF EXISTS "admin tulis point_systems" ON public.point_systems;
CREATE POLICY "admin tulis point_systems" ON public.point_systems
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Izinkan semua orang membaca athlete_points" ON public.athlete_points;
CREATE POLICY "Izinkan semua orang membaca athlete_points" ON public.athlete_points FOR SELECT USING (true);

-- Tulis poin mengikuti hak atas atletnya: provinsi semua, cabang atlet klub wilayahnya
CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public.athletes a WHERE a.id = p_athlete_id AND public.cabang_manages_klub(a.klub_id)
    );
$$;
REVOKE ALL ON FUNCTION public.can_edit_athlete(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.can_edit_athlete(uuid) TO authenticated;

DROP POLICY IF EXISTS "pengelola atlet tulis athlete_points" ON public.athlete_points;
CREATE POLICY "pengelola atlet tulis athlete_points" ON public.athlete_points
    FOR ALL TO authenticated USING (public.can_edit_athlete(athlete_id)) WITH CHECK (public.can_edit_athlete(athlete_id));

-- Terapkan poin dari payload JSON {"nre": 100, "wre": 0} ke athlete_points (hanya sistem aktif)
CREATE OR REPLACE FUNCTION public.apply_athlete_points(p_athlete_id UUID, p_points JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF p_points IS NULL OR jsonb_typeof(p_points) <> 'object' THEN RETURN; END IF;
    INSERT INTO public.athlete_points (athlete_id, system_id, points)
    SELECT p_athlete_id, s.id, GREATEST(0, COALESCE((p_points->>s.code)::INT, 0))
    FROM public.point_systems s
    WHERE s.is_active AND p_points ? s.code
    ON CONFLICT (athlete_id, system_id) DO UPDATE SET points = EXCLUDED.points;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_athlete_points(uuid, jsonb) FROM public;
-- Hanya dipanggil dari fungsi lain (review) & Server Action lewat RLS tabel; tidak diberikan ke authenticated.

-- review_change_request: pakai payload.points, bukan kolom nre/wre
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
                UPDATE public.klub SET name = COALESCE(p->>'name', name) WHERE id = cr.klub_id;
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

-- Kolom legacy: default 0 agar insert baru tidak perlu mengisinya
ALTER TABLE public.athletes ALTER COLUMN nre SET DEFAULT 0;
ALTER TABLE public.athletes ALTER COLUMN wre SET DEFAULT 0;
COMMENT ON COLUMN public.athletes.nre IS 'LEGACY: gunakan athlete_points (system nre)';
COMMENT ON COLUMN public.athletes.wre IS 'LEGACY: gunakan athlete_points (system wre)';
