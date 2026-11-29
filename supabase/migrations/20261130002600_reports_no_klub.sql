-- =============================================================
-- 2600: Fitur Laporan tidak lagi untuk akun Pengurus Klub
--  Laporan berjenjang kini: Pengurus Cabang -> Provinsi, Provinsi -> Pusat.
--  Akun klub tidak bisa membuat laporan maupun mengunggah lampiran laporan. Laporan lama dari klub tetap tersimpan (riwayat).
-- =============================================================
DROP POLICY IF EXISTS "rpt: buat" ON public.reports;
CREATE POLICY "rpt: buat" ON public.reports FOR INSERT TO authenticated
    WITH CHECK (submitted_by = auth.uid() AND status IN ('draft', 'submitted') AND (
        (submitter_role = 'cabang' AND target_level = 'provinsi' AND region = public.my_region() AND klub_id IS NULL)
     OR (submitter_role = 'provinsi' AND target_level = 'pusat' AND public.is_admin() AND klub_id IS NULL AND region IS NULL)
    ));
DROP POLICY IF EXISTS "dokumen: unggah laporan" ON storage.objects;
CREATE POLICY "dokumen: unggah laporan" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'dokumen' AND public.current_admin_role() IN ('cabang', 'admin', 'superadmin')
        AND name ~* '^laporan/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$' AND owner = auth.uid());
