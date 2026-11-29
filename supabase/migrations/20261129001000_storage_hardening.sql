-- =============================================================
-- 1000: Pengerasan Storage bucket media
--  - Hanya nama file berekstensi gambar yang boleh ditulis
--  - Folder yang diizinkan dibatasi per peran
-- =============================================================
DROP POLICY IF EXISTS "media: admin insert" ON storage.objects;
CREATE POLICY "media: admin insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'media' AND public.is_admin()
        AND name ~* '^(berita|events|maps|logos|klub)/[a-z0-9_-]+\.(jpe?g|png|webp|gif|svg)$'
    );

DROP POLICY IF EXISTS "media: admin update" ON storage.objects;
CREATE POLICY "media: admin update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'media' AND public.is_admin())
    WITH CHECK (
        bucket_id = 'media' AND public.is_admin()
        AND name ~* '^(berita|events|maps|logos|klub)/[a-z0-9_-]+\.(jpe?g|png|webp|gif|svg)$'
    );

DROP POLICY IF EXISTS "media: cabang klub insert" ON storage.objects;
CREATE POLICY "media: cabang klub insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'media'
        AND public.current_admin_role() IN ('cabang', 'klub')
        AND name ~* '^(maps|klub)/[a-z0-9_-]+\.(jpe?g|png|webp|gif)$'
    );

-- Batas ukuran 5 MB & tipe MIME tetap (lihat migrasi 0600/0700).
