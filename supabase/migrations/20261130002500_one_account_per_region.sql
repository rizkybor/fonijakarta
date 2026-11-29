-- =============================================================
-- 2500: Satu akun Pengurus Cabang per wilayah (satu akun per klub sudah dijaga admin_users_klub_unique)
--  - index unik admin_users(region) WHERE role = 'cabang'
--  - assign_admin_role / create_klub_account_role memberi pesan jelas bila sudah ada
-- Gagal dengan pesan bila saat ini ada wilayah dengan lebih dari satu akun cabang: rapikan dulu di menu Akun.
-- =============================================================
DO $$ DECLARE v TEXT; BEGIN
  SELECT string_agg(region || ' (' || n || ' akun)', ', ') INTO v
  FROM (SELECT region, count(*) n FROM public.admin_users WHERE role = 'cabang' GROUP BY region HAVING count(*) > 1) d;
  IF v IS NOT NULL THEN RAISE EXCEPTION 'Wilayah dengan lebih dari satu akun Pengurus Cabang: %. Cabut salah satunya dulu di menu Akun.', v; END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_cabang_region_unique ON public.admin_users (region) WHERE role = 'cabang';

CREATE OR REPLACE FUNCTION public.assign_admin_role(p_email TEXT, p_role TEXT, p_region TEXT DEFAULT NULL, p_klub_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID;
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengelola akun'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Supabase Auth. Undang dulu lewat Dashboard.', p_email; END IF;
    IF p_role = 'cabang' AND EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'cabang' AND region = p_region AND user_id <> uid) THEN
        RAISE EXCEPTION 'Wilayah % sudah memiliki akun Pengurus Cabang. Satu wilayah hanya satu akun; cabut akun lama dulu.', p_region;
    END IF;
    IF p_role = 'klub' AND EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'klub' AND klub_id = p_klub_id AND user_id <> uid) THEN
        RAISE EXCEPTION 'Klub ini sudah memiliki akun Pengurus Klub. Satu klub hanya satu akun; cabut akun lama dulu.';
    END IF;
    INSERT INTO public.admin_users (user_id, role, region, klub_id)
    VALUES (uid, p_role, p_region, p_klub_id)
    ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, region = EXCLUDED.region, klub_id = EXCLUDED.klub_id;
END;
$$;
