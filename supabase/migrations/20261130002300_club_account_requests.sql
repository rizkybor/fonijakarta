-- =============================================================
-- 2300: Permohonan akun Pengurus Klub oleh Pengurus Cabang, disetujui Pengurus Provinsi
--  - submissions.type baru: club_account (data: klub_id, email, contact_name, contact_phone)
--  - klub_account_list(): klub mana yang sudah punya akun (provinsi semua, cabang wilayahnya)
--  - create_klub_account_role(): tetapkan peran klub untuk user Auth yang sudah dibuat (hak akun_klub.review)
--  - hak baru akun_klub.review (bawaan: admin = true)
-- =============================================================

ALTER TABLE public.submissions DROP CONSTRAINT IF EXISTS submissions_type_check;
ALTER TABLE public.submissions ADD CONSTRAINT submissions_type_check
    CHECK (type IN ('event_proposal', 'map_proposal', 'certification', 'general', 'club_account'));

INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','akun_klub.review',true), ('cabang','akun_klub.review',false), ('klub','akun_klub.review',false)
ON CONFLICT (role, key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.klub_account_list()
RETURNS TABLE (klub_id UUID, user_id UUID, email TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT a.klub_id, a.user_id, u.email::TEXT, a.created_at
    FROM public.admin_users a
    JOIN auth.users u ON u.id = a.user_id
    JOIN public.klub k ON k.id = a.klub_id
    WHERE a.role = 'klub' AND a.klub_id IS NOT NULL
      AND (public.is_admin() OR k.region = public.my_region());
$$;
REVOKE ALL ON FUNCTION public.klub_account_list() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.klub_account_list() TO authenticated;

-- Menetapkan peran klub untuk user Auth yang sudah ada; hanya pemilik hak akun_klub.review (provinsi)
CREATE OR REPLACE FUNCTION public.create_klub_account_role(p_email TEXT, p_klub_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID;
BEGIN
    IF NOT public.has_permission('akun_klub.review') THEN RAISE EXCEPTION 'Hanya Pengurus Provinsi dengan hak Setujui akun klub'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.klub WHERE id = p_klub_id) THEN RAISE EXCEPTION 'Klub tidak ditemukan'; END IF;
    IF EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'klub' AND klub_id = p_klub_id) THEN RAISE EXCEPTION 'Klub ini sudah memiliki akun'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Auth', p_email; END IF;
    IF EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = uid AND role = 'superadmin') THEN RAISE EXCEPTION 'Email ini milik superadmin'; END IF;
    INSERT INTO public.admin_users (user_id, role, region, klub_id) VALUES (uid, 'klub', NULL, p_klub_id)
    ON CONFLICT (user_id) DO UPDATE SET role = 'klub', region = NULL, klub_id = EXCLUDED.klub_id;
    RETURN uid;
END;
$$;
REVOKE ALL ON FUNCTION public.create_klub_account_role(text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_klub_account_role(text, uuid) TO authenticated;
