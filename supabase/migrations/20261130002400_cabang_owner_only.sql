-- =============================================================
-- 2400: Pengurus Cabang hanya boleh mengubah/menghapus data yang dibuatnya sendiri
--  Data yang dibuat Pengurus Provinsi (superadmin/admin) atau akun lain hanya bisa dilihat oleh cabang.
--  Berlaku untuk klub, athletes (+ athlete_points, athlete_profiles), sdm_tersertifikasi, galeripeta.
--  Provinsi tetap bebas. Membuat data baru tetap boleh dalam wilayah cabang.
-- =============================================================

-- Apakah pemanggil boleh mengubah baris dengan created_by tertentu: provinsi selalu; cabang hanya miliknya
CREATE OR REPLACE FUNCTION public.owns_row(p_created_by UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR (p_created_by IS NOT NULL AND p_created_by = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.owns_row(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.owns_row(uuid) TO authenticated;

-- klub: INSERT bebas (hak + wilayah); UPDATE/DELETE juga harus pemilik
DROP POLICY IF EXISTS "hak klub.manage" ON public.klub;
DROP POLICY IF EXISTS "hak klub.manage insert" ON public.klub;
DROP POLICY IF EXISTS "hak klub.manage ubah" ON public.klub;
DROP POLICY IF EXISTS "hak klub.manage hapus" ON public.klub;
CREATE POLICY "hak klub.manage insert" ON public.klub FOR INSERT TO authenticated
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak klub.manage ubah" ON public.klub FOR UPDATE TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by))
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak klub.manage hapus" ON public.klub FOR DELETE TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by));

-- athletes
DROP POLICY IF EXISTS "hak klub.manage" ON public.athletes;
DROP POLICY IF EXISTS "hak klub.manage insert" ON public.athletes;
DROP POLICY IF EXISTS "hak klub.manage ubah" ON public.athletes;
DROP POLICY IF EXISTS "hak klub.manage hapus" ON public.athletes;
CREATE POLICY "hak klub.manage insert" ON public.athletes FOR INSERT TO authenticated
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)));
CREATE POLICY "hak klub.manage ubah" ON public.athletes FOR UPDATE TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)) AND public.owns_row(created_by))
    WITH CHECK (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)));
CREATE POLICY "hak klub.manage hapus" ON public.athletes FOR DELETE TO authenticated
    USING (public.has_permission('klub.manage') AND (public.my_region() IS NULL OR public.cabang_manages_klub(klub_id)) AND public.owns_row(created_by));

-- poin & profil atlet mengikuti kepemilikan atletnya
CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('klub.manage') AND (
        public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = p_athlete_id AND public.cabang_manages_klub(a.klub_id) AND public.owns_row(a.created_by))
    );
$$;

-- sdm_tersertifikasi
DROP POLICY IF EXISTS "hak sdm.manage" ON public.sdm_tersertifikasi;
DROP POLICY IF EXISTS "hak sdm.manage insert" ON public.sdm_tersertifikasi;
DROP POLICY IF EXISTS "hak sdm.manage ubah" ON public.sdm_tersertifikasi;
DROP POLICY IF EXISTS "hak sdm.manage hapus" ON public.sdm_tersertifikasi;
CREATE POLICY "hak sdm.manage insert" ON public.sdm_tersertifikasi FOR INSERT TO authenticated
    WITH CHECK (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak sdm.manage ubah" ON public.sdm_tersertifikasi FOR UPDATE TO authenticated
    USING (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by))
    WITH CHECK (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak sdm.manage hapus" ON public.sdm_tersertifikasi FOR DELETE TO authenticated
    USING (public.has_permission('sdm.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by));

-- galeripeta
DROP POLICY IF EXISTS "hak peta.manage" ON public.galeripeta;
DROP POLICY IF EXISTS "hak peta.manage insert" ON public.galeripeta;
DROP POLICY IF EXISTS "hak peta.manage ubah" ON public.galeripeta;
DROP POLICY IF EXISTS "hak peta.manage hapus" ON public.galeripeta;
CREATE POLICY "hak peta.manage insert" ON public.galeripeta FOR INSERT TO authenticated
    WITH CHECK (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak peta.manage ubah" ON public.galeripeta FOR UPDATE TO authenticated
    USING (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by))
    WITH CHECK (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()));
CREATE POLICY "hak peta.manage hapus" ON public.galeripeta FOR DELETE TO authenticated
    USING (public.has_permission('peta.manage') AND (public.my_region() IS NULL OR region = public.my_region()) AND public.owns_row(created_by));
