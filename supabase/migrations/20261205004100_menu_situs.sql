-- =============================================================
-- 4100: Menu situs publik bisa diaktifkan/nonaktifkan dari SISDAT
--  - site_settings kunci "menu": { profil, berita, events, galeri, maps, keanggotaan, contact: boolean }
--  - hak baru menu.manage (bawaan: Admin Provinsi = true; Humas, Cabang, Klub = false; superadmin selalu)
--  - kunci "menu" hanya boleh ditulis pemegang menu.manage (policy beranda.manage dikecualikan dari kunci ini)
-- Butuh migrasi 4000 (peran humas). Idempoten: aman dijalankan ulang.
-- =============================================================

INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','menu.manage',true),
  ('humas','menu.manage',false),
  ('cabang','menu.manage',false),
  ('klub','menu.manage',false)
ON CONFLICT (role, key) DO NOTHING;

-- Tampilan situs (beranda.manage) tetap boleh menulis kunci lain, kecuali "menu"
DROP POLICY IF EXISTS "hak beranda.manage" ON public.site_settings;
CREATE POLICY "hak beranda.manage" ON public.site_settings FOR ALL TO authenticated
    USING (key <> 'menu' AND public.has_permission('beranda.manage'))
    WITH CHECK (key <> 'menu' AND public.has_permission('beranda.manage'));

DROP POLICY IF EXISTS "hak menu.manage" ON public.site_settings;
CREATE POLICY "hak menu.manage" ON public.site_settings FOR ALL TO authenticated
    USING (key = 'menu' AND public.has_permission('menu.manage'))
    WITH CHECK (key = 'menu' AND public.has_permission('menu.manage'));

-- Nilai awal: semua menu aktif
INSERT INTO public.site_settings (key, value) VALUES
  ('menu', '{"profil":true,"berita":true,"events":true,"galeri":true,"maps":true,"keanggotaan":true,"contact":true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
