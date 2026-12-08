-- =============================================================
-- 5400: Pengurus Cabang mengelola penuh akun Pengurus Klub di wilayahnya
--  Dengan hak akun.manage, Pengurus Cabang bisa membuat akun, mereset sandi, mencabut akses, dan menghapus akun,
--  HANYA untuk akun Pengurus Klub yang klubnya berada di wilayahnya. Cabang TIDAK bisa mengubah peran akun.
--  Contoh: akun klub Jakarta Selatan hanya bisa dikelola Pengurus Cabang Jakarta Selatan (dan Pengurus Provinsi).
--  Pengaman:
--  - Cabang hanya bisa menetapkan peran 'klub' dengan klub di wilayahnya.
--  - Cabang hanya bisa menetapkan peran untuk email yang BELUM memiliki peran apa pun (akun baru),
--    sehingga tidak bisa mengubah peran/klub akun yang sudah ada.
-- Butuh migrasi 5300. Idempoten: aman dijalankan ulang.
-- =============================================================

CREATE OR REPLACE FUNCTION public.assign_admin_role(p_email TEXT, p_role TEXT, p_region TEXT DEFAULT NULL, p_klub_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID; cur TEXT; is_cabang BOOLEAN := false;
BEGIN
    IF NOT public.can_manage_accounts() THEN
        IF NOT (public.current_admin_role() = 'cabang' AND public.has_permission('akun.manage')) THEN
            RAISE EXCEPTION 'Tidak berwenang mengelola akun';
        END IF;
        is_cabang := true;
        IF p_role <> 'klub' THEN RAISE EXCEPTION 'Pengurus Cabang hanya dapat mengelola akun Pengurus Klub'; END IF;
        IF NOT EXISTS (SELECT 1 FROM public.klub WHERE id = p_klub_id AND region = public.my_region()) THEN
            RAISE EXCEPTION 'Klub tidak ditemukan atau berada di luar wilayah Anda';
        END IF;
    END IF;
    IF p_role NOT IN ('admin', 'humas', 'bendahara', 'cabang', 'klub') THEN RAISE EXCEPTION 'Peran tidak diizinkan'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Supabase Auth. Undang dulu lewat Dashboard.', p_email; END IF;
    SELECT role INTO cur FROM public.admin_users WHERE user_id = uid;
    IF cur = 'superadmin' THEN RAISE EXCEPTION 'Akun superadmin tidak bisa diubah lewat form ini'; END IF;
    IF uid = auth.uid() AND NOT public.is_superadmin() THEN RAISE EXCEPTION 'Peran akun sendiri tidak bisa diubah'; END IF;
    IF is_cabang AND cur IS NOT NULL THEN
        RAISE EXCEPTION 'Email ini sudah dipakai akun lain (peran %). Gunakan email lain untuk akun klub.', cur;
    END IF;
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

-- Cabut akses: siapa pun yang berwenang atas akun itu (can_manage_account), kecuali akun sendiri
CREATE OR REPLACE FUNCTION public.remove_admin_role(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Tidak bisa menghapus akun sendiri'; END IF;
    IF NOT public.can_manage_account(p_user_id) THEN RAISE EXCEPTION 'Tidak berwenang mengelola akun ini'; END IF;
    DELETE FROM public.admin_users WHERE user_id = p_user_id;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['assign_admin_role(text,text,text,uuid)', 'remove_admin_role(uuid)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
