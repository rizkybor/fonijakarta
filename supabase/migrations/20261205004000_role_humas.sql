-- =============================================================
-- 4000: Peran baru "humas" (Humas Pengurus Provinsi)
--  - Mengelola komunikasi publik: tampilan beranda & wilayah tampil, berita, events & kalender,
--    galeri kegiatan, mitra & sponsor, pengumuman; melihat delegasi (bahan berita hasil lomba).
--  - Tanpa akses data keanggotaan, persetujuan, pengajuan, laporan, arsip, akun, riwayat.
--  - Semua hak diatur lewat role_permissions sehingga superadmin tetap bisa mengubahnya di menu Peran & hak.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Izinkan nilai 'humas' pada admin_users.role
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users
    ADD CONSTRAINT admin_users_role_check
    CHECK (role IN ('superadmin', 'admin', 'humas', 'cabang', 'klub'));

-- 1b) Cakupan akun: Humas seperti Pengurus Provinsi, tanpa wilayah dan tanpa klub (constraint dari migrasi 0800)
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_scope_check;
ALTER TABLE public.admin_users
    ADD CONSTRAINT admin_users_scope_check CHECK (
        (role IN ('superadmin', 'admin', 'humas') AND region IS NULL AND klub_id IS NULL) OR
        (role = 'cabang' AND region IS NOT NULL AND klub_id IS NULL) OR
        (role = 'klub'   AND klub_id IS NOT NULL)
    );

-- 2) Izinkan 'humas' pada role_permissions.role (constraint bawaan dari CREATE TABLE migrasi 1800)
ALTER TABLE public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_check;
ALTER TABLE public.role_permissions
    ADD CONSTRAINT role_permissions_role_check
    CHECK (role IN ('admin', 'humas', 'cabang', 'klub'));

-- 3) Hak bawaan Humas (sama dengan DEFAULT_PERMISSIONS.humas di src/lib/auth/permissions.ts).
--    Hanya diisi bila belum ada, agar penyesuaian superadmin tidak tertimpa saat migrasi dijalankan ulang.
INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('humas','beranda.manage',true),
  ('humas','berita.manage',true),
  ('humas','events.manage',true),
  ('humas','galeri.manage',true),
  ('humas','peta.manage',false),
  ('humas','atlet.view',false),
  ('humas','klub.manage',false),
  ('humas','sdm.manage',false),
  ('humas','persetujuan.review',false),
  ('humas','pengajuan.review',false),
  ('humas','akun_klub.review',false),
  ('humas','laporan.review',false),
  ('humas','delegasi.view',true),
  ('humas','delegasi.manage',false),
  ('humas','sistem_poin.manage',false),
  ('humas','pengurus.manage',false),
  ('humas','partner.manage',true),
  ('humas','pengumuman.manage',true),
  ('humas','arsip.manage',false),
  ('humas','aktivitas.view',false),
  ('humas','penyimpanan.view',false)
ON CONFLICT (role, key) DO NOTHING;

-- 4) Storage media: hapus/ganti berkas mengikuti hak modul (sebelumnya hanya is_admin()).
--    Humas perlu mengganti gambar berita, events, beranda, dan logo mitra/pengumuman.
DROP POLICY IF EXISTS "media: hapus sesuai hak" ON storage.objects;
CREATE POLICY "media: hapus sesuai hak" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1]));
DROP POLICY IF EXISTS "media: ubah sesuai hak" ON storage.objects;
CREATE POLICY "media: ubah sesuai hak" ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1]))
    WITH CHECK (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1]));

-- 5) Superadmin dapat mengubah hak Humas di menu Peran & hak
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah hak akses'; END IF;
    IF p_role NOT IN ('admin','humas','cabang','klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.set_permission(text, text, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.set_permission(text, text, boolean) TO authenticated;

-- 6) Pengumuman: penerima bawaan mencakup Humas; pengumuman aktif untuk semua peran ikut tampil ke Humas
ALTER TABLE public.announcements ALTER COLUMN audience SET DEFAULT ARRAY['superadmin','admin','humas','cabang','klub'];
UPDATE public.announcements SET audience = array_append(audience, 'humas')
    WHERE audience @> ARRAY['superadmin','admin','cabang','klub'] AND NOT ('humas' = ANY (audience));
