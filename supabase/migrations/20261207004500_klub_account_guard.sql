-- =============================================================
-- 4500: Pengaman persetujuan akun Pengurus Klub
--  create_klub_account_role (dipakai Admin Provinsi dengan hak akun_klub.review) sebelumnya hanya menolak email
--  superadmin, sehingga email milik akun lain (Admin, Humas, Bendahara, Pengurus Cabang/Klub) bisa diubah perannya
--  menjadi Pengurus Klub. Kini fungsi ini hanya boleh menetapkan peran untuk email yang BELUM memiliki peran apa pun.
--  Membuat/mengubah peran akun Pengurus Provinsi (admin, humas, bendahara) tetap hanya lewat superadmin (assign_admin_role).
-- Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE OR REPLACE FUNCTION public.create_klub_account_role(p_email TEXT, p_klub_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID; cur TEXT;
BEGIN
    IF NOT public.has_permission('akun_klub.review') THEN RAISE EXCEPTION 'Hanya Pengurus Provinsi dengan hak Setujui akun klub'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.klub WHERE id = p_klub_id) THEN RAISE EXCEPTION 'Klub tidak ditemukan'; END IF;
    IF EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'klub' AND klub_id = p_klub_id) THEN RAISE EXCEPTION 'Klub ini sudah memiliki akun'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Auth', p_email; END IF;
    SELECT role INTO cur FROM public.admin_users WHERE user_id = uid;
    IF cur IS NOT NULL THEN
        RAISE EXCEPTION 'Email ini sudah dipakai akun lain (peran %). Gunakan email lain untuk akun klub, atau minta superadmin mengubahnya di menu Akun.', cur;
    END IF;
    INSERT INTO public.admin_users (user_id, role, region, klub_id) VALUES (uid, 'klub', NULL, p_klub_id);
    RETURN uid;
END;
$$;
REVOKE ALL ON FUNCTION public.create_klub_account_role(text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_klub_account_role(text, uuid) TO authenticated;
