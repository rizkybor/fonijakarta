-- =============================================================
-- 5300: Menu Akun & Peran & hak bisa didelegasikan
--  - Hak baru: akun.manage (menu Akun) dan peran.manage (menu Peran & hak).
--  - Admin Provinsi kini memiliki seluruh menu Organisasi: Surat, Arsip, Kas Pengprov, Pengurus, Mitra & sponsor,
--    Pengumuman, Akun, Peran & hak.
--  - Pengurus Cabang mendapat menu Akun yang HANYA menampilkan akun Pengurus Klub di wilayahnya (lihat + reset sandi).
--    Membuat akun klub tetap lewat Pengajuan (permohonan akun klub) yang disetujui Pengurus Provinsi.
--  Pengaman:
--  - Akun superadmin tidak bisa diubah, dicabut, atau dihapus selain oleh superadmin; peran superadmin tidak bisa diberikan.
--  - Hak akun.manage & peran.manage hanya bisa diubah oleh superadmin (mencegah eskalasi hak).
-- Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Baris hak baru untuk setiap peran (bawaan false), lalu bawaan sesuai permintaan
INSERT INTO public.role_permissions (role, key, allowed)
SELECT r.role, k.key, false
FROM (VALUES ('admin'), ('humas'), ('bendahara'), ('cabang'), ('klub')) r(role)
CROSS JOIN (VALUES ('akun.manage'), ('peran.manage')) k(key)
ON CONFLICT (role, key) DO NOTHING;

INSERT INTO public.role_permissions (role, key, allowed) VALUES
    ('admin', 'surat.manage', true), ('admin', 'arsip.manage', true), ('admin', 'kas.manage', true),
    ('admin', 'pengurus.manage', true), ('admin', 'partner.manage', true), ('admin', 'pengumuman.manage', true),
    ('admin', 'akun.manage', true), ('admin', 'peran.manage', true),
    ('cabang', 'akun.manage', true)
ON CONFLICT (role, key) DO UPDATE SET allowed = true;

-- 2) Cakupan pengelolaan akun
-- Pengelola akun tingkat provinsi (semua akun kecuali superadmin).
CREATE OR REPLACE FUNCTION public.can_manage_accounts()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_superadmin() OR (
        public.current_admin_role() IN ('admin', 'humas', 'bendahara') AND public.has_permission('akun.manage')
    );
$$;

-- Boleh mengelola akun tertentu? Superadmin: semua. Pengelola provinsi: semua kecuali superadmin.
-- Pengurus Cabang (akun.manage): hanya akun Pengurus Klub yang klubnya di wilayahnya.
CREATE OR REPLACE FUNCTION public.can_manage_account(p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE
        WHEN public.is_superadmin() THEN true
        WHEN EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = p_user_id AND role = 'superadmin') THEN false
        WHEN public.can_manage_accounts() THEN true
        WHEN public.current_admin_role() = 'cabang' AND public.has_permission('akun.manage') THEN EXISTS (
            SELECT 1 FROM public.admin_users a JOIN public.klub k ON k.id = a.klub_id
            WHERE a.user_id = p_user_id AND a.role = 'klub' AND k.region = public.my_region()
        )
        ELSE false
    END;
$$;

-- 3) Daftar akun: Pengurus Provinsi (seperti sebelumnya) + pengelola akun; cabang hanya akun klub wilayahnya
CREATE OR REPLACE FUNCTION public.list_admin_accounts()
RETURNS TABLE (user_id UUID, email TEXT, role TEXT, region TEXT, klub_id UUID, klub_name TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT a.user_id, u.email::TEXT, a.role, a.region, a.klub_id, k.name, a.created_at
    FROM public.admin_users a
    JOIN auth.users u ON u.id = a.user_id
    LEFT JOIN public.klub k ON k.id = a.klub_id
    WHERE public.is_admin() OR public.can_manage_accounts()
       OR (public.current_admin_role() = 'cabang' AND public.has_permission('akun.manage')
           AND a.role = 'klub' AND k.region = public.my_region())
    ORDER BY a.role, a.region, k.name, u.email;
$$;

-- 4) Tetapkan peran: superadmin atau pengelola akun provinsi. Tidak bisa memberi/mengubah superadmin.
CREATE OR REPLACE FUNCTION public.assign_admin_role(p_email TEXT, p_role TEXT, p_region TEXT DEFAULT NULL, p_klub_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID; cur TEXT;
BEGIN
    IF NOT public.can_manage_accounts() THEN RAISE EXCEPTION 'Tidak berwenang mengelola akun'; END IF;
    IF p_role NOT IN ('admin', 'humas', 'bendahara', 'cabang', 'klub') THEN RAISE EXCEPTION 'Peran tidak diizinkan'; END IF;
    SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(p_email);
    IF uid IS NULL THEN RAISE EXCEPTION 'User % belum ada di Supabase Auth. Undang dulu lewat Dashboard.', p_email; END IF;
    SELECT role INTO cur FROM public.admin_users WHERE user_id = uid;
    IF cur = 'superadmin' THEN RAISE EXCEPTION 'Akun superadmin tidak bisa diubah lewat form ini'; END IF;
    IF uid = auth.uid() AND NOT public.is_superadmin() THEN RAISE EXCEPTION 'Peran akun sendiri tidak bisa diubah'; END IF;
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

-- 5) Cabut akses: pengelola akun provinsi, tidak untuk superadmin maupun akun sendiri
CREATE OR REPLACE FUNCTION public.remove_admin_role(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.can_manage_accounts() THEN RAISE EXCEPTION 'Tidak berwenang mengelola akun'; END IF;
    IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Tidak bisa menghapus akun sendiri'; END IF;
    IF NOT public.can_manage_account(p_user_id) THEN RAISE EXCEPTION 'Akun superadmin tidak bisa dicabut dari sini'; END IF;
    DELETE FROM public.admin_users WHERE user_id = p_user_id;
END;
$$;

-- 6) Ubah hak: superadmin atau pemegang peran.manage (tingkat provinsi). Hak akun/peran hanya superadmin.
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.is_superadmin() OR (public.current_admin_role() IN ('admin', 'humas', 'bendahara') AND public.has_permission('peran.manage'))) THEN
        RAISE EXCEPTION 'Tidak berwenang mengubah hak akses';
    END IF;
    IF p_role NOT IN ('admin', 'humas', 'bendahara', 'cabang', 'klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    IF p_key IN ('akun.manage', 'peran.manage') AND NOT public.is_superadmin() THEN
        RAISE EXCEPTION 'Hak kelola akun dan peran hanya bisa diubah superadmin';
    END IF;
    -- Tidak berlaku untuk peran itu: Peran & hak hanya tingkat provinsi; akun klub tidak mengelola akun.
    IF p_allowed AND ((p_key = 'peran.manage' AND p_role IN ('cabang', 'klub')) OR (p_key = 'akun.manage' AND p_role = 'klub')) THEN
        RAISE EXCEPTION 'Hak ini tidak berlaku untuk peran tersebut';
    END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['can_manage_accounts()', 'can_manage_account(uuid)', 'list_admin_accounts()',
                             'assign_admin_role(text,text,text,uuid)', 'remove_admin_role(uuid)', 'set_permission(text,text,boolean)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
