-- =============================================================
-- 1800: Role & Permission yang dapat diatur Superadmin
--  - role_permissions(role, key, allowed): hak per peran (superadmin selalu semua)
--  - has_permission(key): dipakai policy RLS & fungsi
--  - my_admin_profile(): menyertakan daftar hak (permissions)
--  - Policy "admin tulis ..." diganti ke has_permission('<modul>.manage') agar hak bisa diberikan ke cabang/klub
-- =============================================================

CREATE TABLE IF NOT EXISTS public.role_permissions (
    role       TEXT NOT NULL CHECK (role IN ('admin', 'cabang', 'klub')),
    key        TEXT NOT NULL,
    allowed    BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (role, key)
);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.role_permissions;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.role_permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_log_activity ON public.role_permissions;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.role_permissions FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "semua akun baca role_permissions" ON public.role_permissions;
CREATE POLICY "semua akun baca role_permissions" ON public.role_permissions FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "superadmin kelola role_permissions" ON public.role_permissions;
CREATE POLICY "superadmin kelola role_permissions" ON public.role_permissions FOR ALL TO authenticated USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());

-- Katalog hak & bawaan (sesuai perilaku sebelum migrasi ini). Hanya diisi bila belum ada.
INSERT INTO public.role_permissions (role, key, allowed) VALUES
  -- Konten
  ('admin','berita.manage',true),        ('cabang','berita.manage',false),      ('klub','berita.manage',false),
  ('admin','events.manage',true),        ('cabang','events.manage',false),      ('klub','events.manage',false),
  ('admin','peta.manage',true),          ('cabang','peta.manage',true),         ('klub','peta.manage',false),
  -- Keanggotaan
  ('admin','klub.manage',true),          ('cabang','klub.manage',true),         ('klub','klub.manage',false),
  ('admin','sdm.manage',true),           ('cabang','sdm.manage',true),          ('klub','sdm.manage',false),
  ('admin','persetujuan.review',true),   ('cabang','persetujuan.review',true),  ('klub','persetujuan.review',false),
  ('admin','pengajuan.review',true),     ('cabang','pengajuan.review',true),    ('klub','pengajuan.review',false),
  ('admin','laporan.review',true),       ('cabang','laporan.review',true),      ('klub','laporan.review',false),
  ('admin','delegasi.view',true),        ('cabang','delegasi.view',true),       ('klub','delegasi.view',true),
  ('admin','delegasi.manage',true),      ('cabang','delegasi.manage',false),    ('klub','delegasi.manage',false),
  ('admin','sistem_poin.manage',true),   ('cabang','sistem_poin.manage',false), ('klub','sistem_poin.manage',false),
  -- Organisasi
  ('admin','pengurus.manage',false),     ('cabang','pengurus.manage',false),    ('klub','pengurus.manage',false),
  ('admin','partner.manage',false),      ('cabang','partner.manage',false),     ('klub','partner.manage',false),
  ('admin','pengumuman.manage',true),    ('cabang','pengumuman.manage',false),  ('klub','pengumuman.manage',false),
  ('admin','arsip.manage',true),         ('cabang','arsip.manage',false),       ('klub','arsip.manage',false),
  -- Sistem
  ('admin','aktivitas.view',false),      ('cabang','aktivitas.view',false),     ('klub','aktivitas.view',false),
  ('admin','penyimpanan.view',false),    ('cabang','penyimpanan.view',false),   ('klub','penyimpanan.view',false)
ON CONFLICT (role, key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.has_permission(p_key TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_superadmin() OR EXISTS (
        SELECT 1 FROM public.role_permissions rp WHERE rp.role = public.current_admin_role() AND rp.key = p_key AND rp.allowed
    );
$$;
REVOKE ALL ON FUNCTION public.has_permission(text) FROM public;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated, anon;

-- Profil sesi + daftar hak
CREATE OR REPLACE FUNCTION public.my_admin_profile()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE WHEN a.user_id IS NULL THEN NULL ELSE jsonb_build_object(
        'role', a.role, 'region', a.region, 'klub_id', a.klub_id, 'klub_name', k.name,
        'permissions', CASE WHEN a.role = 'superadmin'
            THEN (SELECT COALESCE(jsonb_agg(DISTINCT key), '[]'::jsonb) FROM public.role_permissions)
            ELSE (SELECT COALESCE(jsonb_agg(key), '[]'::jsonb) FROM public.role_permissions rp WHERE rp.role = a.role AND rp.allowed) END,
        'pending_count', (SELECT count(*) FROM public.change_requests cr LEFT JOIN public.klub kk ON kk.id = cr.klub_id
            WHERE cr.status = 'pending' AND (a.role IN ('superadmin','admin') OR (a.role = 'cabang' AND kk.region = a.region))),
        'submission_count', (SELECT count(*) FROM public.submissions s WHERE s.status = 'pending'
            AND ((a.role IN ('superadmin','admin')) OR (a.role = 'cabang' AND s.target_level = 'cabang' AND s.region = a.region))),
        'report_count', (SELECT count(*) FROM public.reports r WHERE r.status = 'submitted' AND r.submitted_by <> a.user_id
            AND ((a.role IN ('superadmin','admin') AND r.target_level IN ('provinsi','cabang')) OR (a.role = 'cabang' AND r.target_level = 'cabang' AND r.region = a.region))),
        'unread_count', (SELECT count(*) FROM public.notifications n WHERE n.user_id = a.user_id AND n.read_at IS NULL)
    ) END
    FROM (SELECT auth.uid() AS uid) u LEFT JOIN public.admin_users a ON a.user_id = u.uid LEFT JOIN public.klub k ON k.id = a.klub_id;
$$;

-- Policy tulis per modul: ganti is_admin() -> has_permission(). Policy cabang (wilayah) & klub tetap.
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('berita','admin tulis berita','berita.manage'),
      ('events','admin tulis events','events.manage'),
      ('galeripeta','admin tulis galeripeta','peta.manage'),
      ('klub','admin tulis klub','klub.manage'),
      ('athletes','admin tulis athletes','klub.manage'),
      ('sdm_tersertifikasi','admin tulis sdm_tersertifikasi','sdm.manage'),
      ('point_systems','admin tulis point_systems','sistem_poin.manage'),
      ('pengurus','superadmin tulis pengurus','pengurus.manage'),
      ('partners','superadmin tulis partners','partner.manage'),
      ('archives','admin kelola archives','arsip.manage'),
      ('archive_files','admin kelola archive_files','arsip.manage'),
      ('announcements','admin kelola announcements','pengumuman.manage'),
      ('event_documents','admin kelola event_documents','events.manage'),
      ('delegations','admin kelola delegations','delegasi.manage'),
      ('delegation_categories','admin kelola delegation_categories','delegasi.manage'),
      ('delegation_athletes','admin kelola delegation_athletes','delegasi.manage')
  ) AS t(tbl, pol, key) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.pol, r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'hak ' || r.key, r.tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.has_permission(%L)) WITH CHECK (public.has_permission(%L))', 'hak ' || r.key, r.tbl, r.key, r.key);
  END LOOP;
END $$;

-- Tabel berwilayah: hak modul + cakupan wilayah (cabang hanya wilayahnya; provinsi/klub tanpa batas wilayah)
DROP POLICY IF EXISTS "hak klub.manage" ON public.klub;
CREATE POLICY "hak klub.manage" ON public.klub FOR ALL TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()))
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
DROP POLICY IF EXISTS "hak klub.manage" ON public.athletes;
CREATE POLICY "hak klub.manage" ON public.athletes FOR ALL TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)))
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)));
DROP POLICY IF EXISTS "hak sdm.manage" ON public.sdm_tersertifikasi;
CREATE POLICY "hak sdm.manage" ON public.sdm_tersertifikasi FOR ALL TO authenticated
    USING (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()))
    WITH CHECK (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
DROP POLICY IF EXISTS "hak peta.manage" ON public.galeripeta;
CREATE POLICY "hak peta.manage" ON public.galeripeta FOR ALL TO authenticated
    USING (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()))
    WITH CHECK (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
-- Policy cabang lama digantikan oleh policy "hak" di atas (hak cabang bisa dicabut dari menu Peran & hak)
DROP POLICY IF EXISTS "cabang tulis klub" ON public.klub;
DROP POLICY IF EXISTS "cabang tulis athletes" ON public.athletes;
DROP POLICY IF EXISTS "cabang tulis sdm_tersertifikasi" ON public.sdm_tersertifikasi;
DROP POLICY IF EXISTS "cabang tulis galeripeta" ON public.galeripeta;

-- athlete_points: pengelola atlet
CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('klub.manage') AND (
        public.my_region() IS NULL OR EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = p_athlete_id AND public.cabang_manages_klub(a.klub_id))
    );
$$;

-- Tinjauan: provinsi = has_permission(...review), cabang tetap berdasar wilayah
CREATE OR REPLACE FUNCTION public.can_review_submission(p_target TEXT, p_region TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR (p_target = 'cabang' AND public.my_region() = p_region AND public.has_permission('pengajuan.review'));
$$;
CREATE OR REPLACE FUNCTION public.can_review_report(p_target TEXT, p_region TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR (p_target = 'cabang' AND public.my_region() = p_region AND public.has_permission('laporan.review'));
$$;
DROP POLICY IF EXISTS "cr: provinsi kelola" ON public.change_requests;
CREATE POLICY "cr: provinsi kelola" ON public.change_requests FOR ALL TO authenticated
    USING (public.is_admin() AND public.has_permission('persetujuan.review')) WITH CHECK (public.is_admin() AND public.has_permission('persetujuan.review'));

-- Delegasi: hak lihat untuk cabang/klub mengikuti delegasi.view
DROP POLICY IF EXISTS "cabang baca delegations" ON public.delegations;
CREATE POLICY "cabang baca delegations" ON public.delegations FOR SELECT TO authenticated USING (public.my_region() IS NOT NULL AND public.has_permission('delegasi.view'));
DROP POLICY IF EXISTS "cabang baca delegation_categories" ON public.delegation_categories;
CREATE POLICY "cabang baca delegation_categories" ON public.delegation_categories FOR SELECT TO authenticated USING (public.my_region() IS NOT NULL AND public.has_permission('delegasi.view'));

-- Sistem: aktivitas & penyimpanan
DROP POLICY IF EXISTS "superadmin baca activity_log" ON public.activity_log;
CREATE POLICY "superadmin baca activity_log" ON public.activity_log FOR SELECT TO authenticated USING (public.has_permission('aktivitas.view'));
CREATE OR REPLACE FUNCTION public.storage_usage()
RETURNS TABLE (user_id UUID, email TEXT, role TEXT, region TEXT, klub_name TEXT, bucket TEXT, files BIGINT, bytes BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT o.owner, u.email::TEXT, a.role, a.region, k.name, o.bucket_id, count(*)::BIGINT, COALESCE(sum((o.metadata->>'size')::BIGINT), 0)::BIGINT
    FROM storage.objects o LEFT JOIN auth.users u ON u.id = o.owner LEFT JOIN public.admin_users a ON a.user_id = o.owner LEFT JOIN public.klub k ON k.id = a.klub_id
    WHERE public.has_permission('penyimpanan.view')
    GROUP BY o.owner, u.email, a.role, a.region, k.name, o.bucket_id ORDER BY 8 DESC;
$$;
CREATE OR REPLACE FUNCTION public.storage_largest(p_limit INT DEFAULT 50)
RETURNS TABLE (bucket TEXT, name TEXT, owner_email TEXT, bytes BIGINT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT o.bucket_id, o.name, u.email::TEXT, COALESCE((o.metadata->>'size')::BIGINT, 0), o.created_at
    FROM storage.objects o LEFT JOIN auth.users u ON u.id = o.owner
    WHERE public.has_permission('penyimpanan.view') ORDER BY 4 DESC LIMIT GREATEST(1, LEAST(p_limit, 200));
$$;

-- Storage media: unggah ke folder mengikuti hak modul
CREATE OR REPLACE FUNCTION public.can_upload_media(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE p_folder
        WHEN 'berita' THEN public.has_permission('berita.manage')
        WHEN 'events' THEN public.has_permission('events.manage')
        WHEN 'maps'   THEN public.has_permission('peta.manage')
        WHEN 'logos'  THEN public.has_permission('partner.manage') OR public.has_permission('pengumuman.manage')
        WHEN 'klub'   THEN public.has_permission('klub.manage') OR public.current_admin_role() = 'klub'
        ELSE false END;
$$;
REVOKE ALL ON FUNCTION public.can_upload_media(text) FROM public;
GRANT EXECUTE ON FUNCTION public.can_upload_media(text) TO authenticated;
DROP POLICY IF EXISTS "media: admin insert" ON storage.objects;
DROP POLICY IF EXISTS "media: cabang klub insert" ON storage.objects;
DROP POLICY IF EXISTS "media: unggah sesuai hak" ON storage.objects;
CREATE POLICY "media: unggah sesuai hak" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1])
        AND name ~* '^(berita|events|maps|logos|klub)/[a-z0-9_-]+\.(jpe?g|png|webp|gif|svg)$');
DROP POLICY IF EXISTS "dokumen: admin unggah event" ON storage.objects;
CREATE POLICY "dokumen: admin unggah event" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'dokumen' AND public.has_permission('events.manage') AND name ~* '^events/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');
DROP POLICY IF EXISTS "dokumen: admin baca event" ON storage.objects;
CREATE POLICY "dokumen: admin baca event" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'dokumen' AND public.has_permission('events.manage') AND name LIKE 'events/%');
DROP POLICY IF EXISTS "dokumen: admin hapus event" ON storage.objects;
CREATE POLICY "dokumen: admin hapus event" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'dokumen' AND public.has_permission('events.manage') AND name LIKE 'events/%');
DROP POLICY IF EXISTS "dokumen: admin arsip" ON storage.objects;
CREATE POLICY "dokumen: admin arsip" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'dokumen' AND public.has_permission('arsip.manage') AND name LIKE 'arsip/%')
    WITH CHECK (bucket_id = 'dokumen' AND public.has_permission('arsip.manage') AND name ~* '^arsip/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');

-- Superadmin mengubah hak
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah hak akses'; END IF;
    IF p_role NOT IN ('admin','cabang','klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.set_permission(text, text, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.set_permission(text, text, boolean) TO authenticated;
