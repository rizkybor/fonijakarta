-- =============================================================
-- 4200: Mode maintenance situs publik
--  - site_settings kunci "maintenance": { enabled, title, message, until }
--  - Ditulis dengan hak menu.manage (bawaan Superadmin & Admin Provinsi, dari migrasi 4100)
--  - Policy beranda.manage tidak boleh menulis kunci "menu" maupun "maintenance"
-- Butuh migrasi 4000 & 4100. Idempoten: aman dijalankan ulang.
-- =============================================================

DROP POLICY IF EXISTS "hak beranda.manage" ON public.site_settings;
CREATE POLICY "hak beranda.manage" ON public.site_settings FOR ALL TO authenticated
    USING (key NOT IN ('menu', 'maintenance') AND public.has_permission('beranda.manage'))
    WITH CHECK (key NOT IN ('menu', 'maintenance') AND public.has_permission('beranda.manage'));

DROP POLICY IF EXISTS "hak menu.manage" ON public.site_settings;
CREATE POLICY "hak menu.manage" ON public.site_settings FOR ALL TO authenticated
    USING (key IN ('menu', 'maintenance') AND public.has_permission('menu.manage'))
    WITH CHECK (key IN ('menu', 'maintenance') AND public.has_permission('menu.manage'));

-- Nilai awal: nonaktif
INSERT INTO public.site_settings (key, value) VALUES
  ('maintenance', '{"enabled":false,"title":"Situs sedang dalam perbaikan","message":"Kami sedang memperbarui situs agar lebih baik untuk seluruh pegiat orienteering Jakarta. Silakan kembali beberapa saat lagi.","until":null}'::jsonb)
ON CONFLICT (key) DO NOTHING;
