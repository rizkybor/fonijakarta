-- =============================================================
-- 4400: Peran baru "bendahara" (Bendahara Pengurus Provinsi)
--  - Hanya mengakses menu Bendahara (hak kas.manage). Tanpa konten situs maupun data keanggotaan.
--  - Akses Bendahara kini HANYA Superadmin dan Bendahara: hak kas.manage untuk Admin Provinsi dicabut.
-- Butuh migrasi 4000 (humas) dan 4300 (bendahara/buku kas). Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Nilai peran
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users ADD CONSTRAINT admin_users_role_check
    CHECK (role IN ('superadmin', 'admin', 'humas', 'bendahara', 'cabang', 'klub'));

-- 2) Cakupan: Bendahara seperti Pengurus Provinsi, tanpa wilayah dan tanpa klub
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_scope_check;
ALTER TABLE public.admin_users ADD CONSTRAINT admin_users_scope_check CHECK (
    (role IN ('superadmin', 'admin', 'humas', 'bendahara') AND region IS NULL AND klub_id IS NULL) OR
    (role = 'cabang' AND region IS NOT NULL AND klub_id IS NULL) OR
    (role = 'klub'   AND klub_id IS NOT NULL)
);

ALTER TABLE public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_check;
ALTER TABLE public.role_permissions ADD CONSTRAINT role_permissions_role_check
    CHECK (role IN ('admin', 'humas', 'bendahara', 'cabang', 'klub'));

-- 3) Hak Bendahara: hanya kas.manage (baris lain diisi false agar matriks Peran & hak lengkap)
INSERT INTO public.role_permissions (role, key, allowed)
SELECT 'bendahara', k.key, k.key = 'kas.manage'
FROM (SELECT DISTINCT key FROM public.role_permissions UNION SELECT 'kas.manage') k
ON CONFLICT (role, key) DO NOTHING;

-- 4) Akses Bendahara hanya Superadmin & Bendahara: cabut dari peran lain
UPDATE public.role_permissions SET allowed = false WHERE key = 'kas.manage' AND role IN ('admin', 'humas', 'cabang', 'klub');
UPDATE public.role_permissions SET allowed = true  WHERE key = 'kas.manage' AND role = 'bendahara';

-- 5) Superadmin dapat mengatur hak Bendahara di menu Peran & hak
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah hak akses'; END IF;
    IF p_role NOT IN ('admin','humas','bendahara','cabang','klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.set_permission(text, text, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.set_permission(text, text, boolean) TO authenticated;

-- 6) Pengumuman untuk semua peran ikut tampil ke Bendahara
ALTER TABLE public.announcements ALTER COLUMN audience SET DEFAULT ARRAY['superadmin','admin','humas','bendahara','cabang','klub'];
UPDATE public.announcements SET audience = array_append(audience, 'bendahara')
    WHERE audience @> ARRAY['superadmin','admin','cabang','klub'] AND NOT ('bendahara' = ANY (audience));
