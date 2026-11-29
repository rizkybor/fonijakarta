-- =============================================================
-- 2700: Pengaturan beranda (hero): video YouTube, video unggahan, atau 1-5 gambar (slide otomatis)
--  - site_settings(key, value jsonb): pengaturan situs umum; publik baca, tulis dengan hak beranda.manage
--  - hak baru beranda.manage (bawaan: admin = true)
--  - bucket "video" (publik, 80 MB, mp4/webm) folder beranda/; gambar hero di bucket media folder beranda/
-- =============================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.site_settings;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_log_activity ON public.site_settings;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "semua baca site_settings" ON public.site_settings;
CREATE POLICY "semua baca site_settings" ON public.site_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "hak beranda.manage" ON public.site_settings;
CREATE POLICY "hak beranda.manage" ON public.site_settings FOR ALL TO authenticated
    USING (public.has_permission('beranda.manage')) WITH CHECK (public.has_permission('beranda.manage'));

INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','beranda.manage',true), ('cabang','beranda.manage',false), ('klub','beranda.manage',false)
ON CONFLICT (role, key) DO NOTHING;

-- Nilai awal: video YouTube yang dipakai sebelumnya
INSERT INTO public.site_settings (key, value) VALUES ('hero', '{"kind":"youtube","youtube_id":"Q1NdZ25IMpg","video_url":null,"images":[]}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- updated_by otomatis
DROP TRIGGER IF EXISTS trg_set_audit ON public.site_settings;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_audit();

-- Bucket video
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('video', 'video', true, 83886080, ARRAY['video/mp4', 'video/webm'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "video: publik baca" ON storage.objects;
CREATE POLICY "video: publik baca" ON storage.objects FOR SELECT USING (bucket_id = 'video');
DROP POLICY IF EXISTS "video: kelola beranda" ON storage.objects;
CREATE POLICY "video: kelola beranda" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'video' AND public.has_permission('beranda.manage'))
    WITH CHECK (bucket_id = 'video' AND public.has_permission('beranda.manage') AND name ~* '^beranda/[a-z0-9_-]+\.(mp4|webm)$');

-- Gambar hero di bucket media folder beranda/
CREATE OR REPLACE FUNCTION public.can_upload_media(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE p_folder
        WHEN 'berita'  THEN public.has_permission('berita.manage')
        WHEN 'events'  THEN public.has_permission('events.manage')
        WHEN 'maps'    THEN public.has_permission('peta.manage')
        WHEN 'logos'   THEN public.has_permission('partner.manage') OR public.has_permission('pengumuman.manage')
        WHEN 'klub'    THEN public.has_permission('klub.manage') OR public.current_admin_role() = 'klub'
        WHEN 'beranda' THEN public.has_permission('beranda.manage')
        ELSE false END;
$$;
DROP POLICY IF EXISTS "media: unggah sesuai hak" ON storage.objects;
CREATE POLICY "media: unggah sesuai hak" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'media' AND public.can_upload_media((storage.foldername(name))[1])
        AND name ~* '^(berita|events|maps|logos|klub|beranda)/[a-z0-9_-]+\.(jpe?g|png|webp|gif|svg)$');
