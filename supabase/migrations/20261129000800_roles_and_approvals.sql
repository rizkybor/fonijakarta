-- =============================================================
-- 0800: Level akun & alur persetujuan
--   superadmin : Pengurus Provinsi, semua fitur termasuk kelola akun,
--                struktur pengurus, mitra/sponsor
--   admin      : Pengurus Provinsi, semua konten + persetujuan,
--                TANPA kelola akun / pengurus / mitra
--   cabang     : Pengurus wilayah; kelola klub, atlet, SDM, peta di
--                wilayahnya; meninjau pengajuan dari akun klub
--   klub       : satu akun per klub; melihat klub & atletnya, perubahan
--                diajukan sebagai change_requests yang disetujui cabang
-- =============================================================

-- 1) Perluas admin_users ----------------------------------------------
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users
    ADD CONSTRAINT admin_users_role_check
    CHECK (role IN ('superadmin', 'admin', 'cabang', 'klub'));

ALTER TABLE public.admin_users
    ADD COLUMN IF NOT EXISTS region  TEXT,
    ADD COLUMN IF NOT EXISTS klub_id UUID REFERENCES public.klub (id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_scope_check;
ALTER TABLE public.admin_users
    ADD CONSTRAINT admin_users_scope_check CHECK (
        (role IN ('superadmin', 'admin') AND region IS NULL AND klub_id IS NULL) OR
        (role = 'cabang' AND region IS NOT NULL AND klub_id IS NULL) OR
        (role = 'klub'   AND klub_id IS NOT NULL)
    );

-- satu akun per klub
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_klub_unique
    ON public.admin_users (klub_id) WHERE role = 'klub';

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.admin_users;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.admin_users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Admin yang sudah ada sebelum migrasi ini dianggap superadmin
UPDATE public.admin_users SET role = 'superadmin' WHERE role = 'admin' AND region IS NULL AND klub_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'superadmin');

-- 2) Fungsi peran ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_admin_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT role FROM public.admin_users WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND role = 'superadmin');
$$;

-- is_admin() = Pengurus Provinsi (superadmin atau admin). Dipakai policy lama.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND role IN ('superadmin', 'admin'));
$$;

CREATE OR REPLACE FUNCTION public.my_region()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT region FROM public.admin_users WHERE user_id = auth.uid() AND role = 'cabang';
$$;

CREATE OR REPLACE FUNCTION public.my_klub_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT klub_id FROM public.admin_users WHERE user_id = auth.uid() AND role = 'klub';
$$;

-- Cabang berwenang atas klub tertentu?
CREATE OR REPLACE FUNCTION public.cabang_manages_klub(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.klub k
        WHERE k.id = p_klub_id AND k.region = public.my_region()
    );
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['current_admin_role()', 'is_superadmin()', 'is_admin()', 'my_region()', 'my_klub_id()', 'cabang_manages_klub(uuid)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, anon', f);
    END LOOP;
END $$;

-- 3) Policy: superadmin-only untuk pengurus, partners, admin_users ---------
DROP POLICY IF EXISTS "admin tulis pengurus" ON public.pengurus;
DROP POLICY IF EXISTS "superadmin tulis pengurus" ON public.pengurus;
CREATE POLICY "superadmin tulis pengurus" ON public.pengurus
    FOR ALL TO authenticated USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());

DROP POLICY IF EXISTS "admin tulis partners" ON public.partners;
DROP POLICY IF EXISTS "superadmin tulis partners" ON public.partners;
CREATE POLICY "superadmin tulis partners" ON public.partners
    FOR ALL TO authenticated USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());

DROP POLICY IF EXISTS "admin_users: lihat diri sendiri" ON public.admin_users;
CREATE POLICY "admin_users: lihat diri sendiri" ON public.admin_users
    FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "admin_users: superadmin kelola" ON public.admin_users;
CREATE POLICY "admin_users: superadmin kelola" ON public.admin_users
    FOR ALL TO authenticated USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());

-- 4) Policy cabang: data wilayahnya sendiri -------------------------------
-- (policy "admin tulis ..." untuk Pengurus Provinsi tetap berlaku)
DROP POLICY IF EXISTS "cabang tulis klub" ON public.klub;
CREATE POLICY "cabang tulis klub" ON public.klub
    FOR ALL TO authenticated
    USING (region = public.my_region()) WITH CHECK (region = public.my_region());

DROP POLICY IF EXISTS "cabang tulis athletes" ON public.athletes;
CREATE POLICY "cabang tulis athletes" ON public.athletes
    FOR ALL TO authenticated
    USING (public.cabang_manages_klub(klub_id)) WITH CHECK (public.cabang_manages_klub(klub_id));

DROP POLICY IF EXISTS "cabang tulis sdm_tersertifikasi" ON public.sdm_tersertifikasi;
CREATE POLICY "cabang tulis sdm_tersertifikasi" ON public.sdm_tersertifikasi
    FOR ALL TO authenticated
    USING (region = public.my_region()) WITH CHECK (region = public.my_region());

DROP POLICY IF EXISTS "cabang tulis galeripeta" ON public.galeripeta;
CREATE POLICY "cabang tulis galeripeta" ON public.galeripeta
    FOR ALL TO authenticated
    USING (region = public.my_region()) WITH CHECK (region = public.my_region());

-- Storage: cabang & klub boleh unggah ke folder tertentu
DROP POLICY IF EXISTS "media: cabang klub insert" ON storage.objects;
CREATE POLICY "media: cabang klub insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'media'
        AND public.current_admin_role() IN ('cabang', 'klub')
        AND (storage.foldername(name))[1] IN ('maps', 'klub')
    );

-- 5) Pengajuan perubahan dari akun klub ------------------------------------
CREATE TABLE IF NOT EXISTS public.change_requests (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    klub_id      UUID NOT NULL REFERENCES public.klub (id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    type         TEXT NOT NULL CHECK (type IN ('klub_update', 'athlete_create', 'athlete_update', 'athlete_delete')),
    target_id    UUID,                       -- id atlet untuk athlete_update/delete
    payload      JSONB NOT NULL DEFAULT '{}'::jsonb,
    note         TEXT,                       -- catatan pengaju
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    reviewed_at  TIMESTAMPTZ,
    review_note  TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS change_requests_status_idx ON public.change_requests (status, created_at);
CREATE INDEX IF NOT EXISTS change_requests_klub_idx   ON public.change_requests (klub_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.change_requests;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.change_requests
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cr: klub ajukan" ON public.change_requests;
CREATE POLICY "cr: klub ajukan" ON public.change_requests
    FOR INSERT TO authenticated
    WITH CHECK (klub_id = public.my_klub_id() AND requested_by = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "cr: klub lihat" ON public.change_requests;
CREATE POLICY "cr: klub lihat" ON public.change_requests
    FOR SELECT TO authenticated USING (klub_id = public.my_klub_id());

DROP POLICY IF EXISTS "cr: klub batalkan" ON public.change_requests;
CREATE POLICY "cr: klub batalkan" ON public.change_requests
    FOR DELETE TO authenticated USING (klub_id = public.my_klub_id() AND status = 'pending');

DROP POLICY IF EXISTS "cr: cabang lihat" ON public.change_requests;
CREATE POLICY "cr: cabang lihat" ON public.change_requests
    FOR SELECT TO authenticated USING (public.cabang_manages_klub(klub_id));

DROP POLICY IF EXISTS "cr: provinsi kelola" ON public.change_requests;
CREATE POLICY "cr: provinsi kelola" ON public.change_requests
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6) Tinjau pengajuan (SECURITY DEFINER: menerapkan ke klub/athletes) --------
CREATE OR REPLACE FUNCTION public.review_change_request(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS public.change_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    cr public.change_requests;
    p  JSONB;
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
                SET name = COALESCE(p->>'name', name)
                WHERE id = cr.klub_id;
            WHEN 'athlete_create' THEN
                INSERT INTO public.athletes (klub_id, name, gender, class, nre, wre)
                VALUES (cr.klub_id, p->>'name', p->>'gender', p->>'class',
                        COALESCE((p->>'nre')::INT, 0), COALESCE((p->>'wre')::INT, 0));
            WHEN 'athlete_update' THEN
                UPDATE public.athletes
                SET name   = COALESCE(p->>'name', name),
                    gender = COALESCE(p->>'gender', gender),
                    class  = COALESCE(p->>'class', class),
                    nre    = COALESCE((p->>'nre')::INT, nre),
                    wre    = COALESCE((p->>'wre')::INT, wre)
                WHERE id = cr.target_id AND klub_id = cr.klub_id;
            WHEN 'athlete_delete' THEN
                DELETE FROM public.athletes WHERE id = cr.target_id AND klub_id = cr.klub_id;
        END CASE;
    END IF;

    UPDATE public.change_requests
    SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
        reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
    WHERE id = p_id
    RETURNING * INTO cr;
    RETURN cr;
END;
$$;
REVOKE ALL ON FUNCTION public.review_change_request(UUID, BOOLEAN, TEXT) FROM public;
GRANT EXECUTE ON FUNCTION public.review_change_request(UUID, BOOLEAN, TEXT) TO authenticated;

-- 7) Kelola akun oleh superadmin (user harus sudah ada di auth.users) --------
-- Mengembalikan daftar akun beserta email (auth.users tidak bisa dibaca klien).
CREATE OR REPLACE FUNCTION public.list_admin_accounts()
RETURNS TABLE (user_id UUID, email TEXT, role TEXT, region TEXT, klub_id UUID, klub_name TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT a.user_id, u.email::TEXT, a.role, a.region, a.klub_id, k.name, a.created_at
    FROM public.admin_users a
    JOIN auth.users u ON u.id = a.user_id
    LEFT JOIN public.klub k ON k.id = a.klub_id
    WHERE public.is_admin()
    ORDER BY a.role, a.region, k.name, u.email;
$$;

CREATE OR REPLACE FUNCTION public.assign_admin_role(p_email TEXT, p_role TEXT, p_region TEXT DEFAULT NULL, p_klub_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID;
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengelola akun'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Supabase Auth. Undang dulu lewat Dashboard.', p_email; END IF;
    INSERT INTO public.admin_users (user_id, role, region, klub_id)
    VALUES (uid, p_role, p_region, p_klub_id)
    ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, region = EXCLUDED.region, klub_id = EXCLUDED.klub_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_admin_role(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengelola akun'; END IF;
    IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Tidak bisa menghapus akun sendiri'; END IF;
    DELETE FROM public.admin_users WHERE user_id = p_user_id;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['list_admin_accounts()', 'assign_admin_role(text,text,text,uuid)', 'remove_admin_role(uuid)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;

-- 8) Seed akun Pengurus Provinsi bila user-nya sudah ada di Auth ----------------
INSERT INTO public.admin_users (user_id, role)
SELECT u.id, v.role
FROM (VALUES ('superadmin@fonijakarta.com', 'superadmin'), ('fonijakarta@gmail.com', 'admin')) AS v(email, role)
JOIN auth.users u ON lower(u.email) = v.email
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, region = NULL, klub_id = NULL;
