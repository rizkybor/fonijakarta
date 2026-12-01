-- =============================================================
-- 3600: Unggah foto galeri ke bucket media folder galeri/ (hak galeri.manage)
--  Melengkapi 3500: policy unggah bucket media membatasi folder; galeri/ ditambahkan.
--  Hapus file galeri mengikuti policy "media: admin delete" (Pengurus Provinsi) dan hak galeri.manage.
-- =============================================================
CREATE OR REPLACE FUNCTION public.can_upload_media(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE p_folder
        WHEN 'berita'  THEN public.has_permission('berita.manage')
        WHEN 'events'  THEN public.has_permission('events.manage')
        WHEN 'maps'    THEN public.has_permission('peta.manage')
        WHEN 'logos'   THEN public.has_permission('partner.manage') OR public.has_permission('pengumuman.manage')
        WHEN 'klub'    THEN public.has_permission('klub.manage') OR public.current_admin_role() = 'klub'
        WHEN 'beranda' THEN public.has_permission('beranda.manage')
        WHEN 'galeri'  THEN public.has_permission('galeri.manage')
        ELSE false END;
$$;
REVOKE ALL ON FUNCTION public.can_upload_media(text) FROM public;
GRANT EXECUTE ON FUNCTION public.can_upload_media(text) TO authenticated;

DROP POLICY IF EXISTS "media: unggah sesuai hak" ON storage.objects;
CREATE POLICY "media: unggah sesuai hak" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1])
        AND name ~* '^(berita|events|maps|logos|klub|beranda|galeri)/[a-z0-9_-]+\.(jpe?g|png|webp|gif|svg)$');

DROP POLICY IF EXISTS "media: hapus galeri" ON storage.objects;
CREATE POLICY "media: hapus galeri" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'media' AND name LIKE 'galeri/%' AND public.has_permission('galeri.manage'));
