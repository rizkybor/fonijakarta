-- =============================================================
-- 0600: Bucket Storage "media" untuk gambar berita/events/peta
--  - Publik boleh baca
--  - Hanya admin boleh upload/ubah/hapus
-- Struktur folder: berita/, events/, maps/
-- =============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'media',
    'media',
    true,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
    public             = EXCLUDED.public,
    file_size_limit    = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "media: baca publik"  ON storage.objects;
DROP POLICY IF EXISTS "media: admin insert" ON storage.objects;
DROP POLICY IF EXISTS "media: admin update" ON storage.objects;
DROP POLICY IF EXISTS "media: admin delete" ON storage.objects;

CREATE POLICY "media: baca publik"
ON storage.objects FOR SELECT
USING (bucket_id = 'media');

CREATE POLICY "media: admin insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'media' AND public.is_admin());

CREATE POLICY "media: admin update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'media' AND public.is_admin())
WITH CHECK (bucket_id = 'media' AND public.is_admin());

CREATE POLICY "media: admin delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'media' AND public.is_admin());
