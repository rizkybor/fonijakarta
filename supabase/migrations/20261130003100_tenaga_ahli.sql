-- =============================================================
-- 3100: SDM tersertifikasi → Tenaga Ahli (tersertifikasi maupun belum)
--  - sdm_tersertifikasi.certified (bawaan true untuk data lama), doc_folder (folder lampiran)
--  - sdm_documents: dokumen sertifikat (privat, bucket "dokumen" folder sdm/<doc_folder>/, maks 1,5 MB/berkas)
--    baca & kelola: pemegang hak sdm.manage sesuai cakupan wilayah (cabang: wilayahnya; ubah/hapus: buatannya)
--  - Wajib minimal 1 dokumen untuk tenaga ahli tersertifikasi ditegakkan di aplikasi (server action).
-- =============================================================
ALTER TABLE public.sdm_tersertifikasi ADD COLUMN IF NOT EXISTS certified BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.sdm_tersertifikasi ADD COLUMN IF NOT EXISTS doc_folder TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS sdm_doc_folder_uq ON public.sdm_tersertifikasi (doc_folder) WHERE doc_folder IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.sdm_documents (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sdm_id     UUID NOT NULL REFERENCES public.sdm_tersertifikasi (id) ON DELETE CASCADE,
    path       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    size       INTEGER NOT NULL DEFAULT 0,
    mime       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS sdm_documents_sdm_idx ON public.sdm_documents (sdm_id, created_at);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.sdm_documents;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.sdm_documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.sdm_documents;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.sdm_documents FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.sdm_documents;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.sdm_documents FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.sdm_documents ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_view_sdm(p_sdm_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('sdm.manage') AND (
        public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.sdm_tersertifikasi s WHERE s.id = p_sdm_id AND s.region = public.my_region())
    );
$$;
CREATE OR REPLACE FUNCTION public.can_edit_sdm(p_sdm_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('sdm.manage') AND (
        public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.sdm_tersertifikasi s WHERE s.id = p_sdm_id AND s.region = public.my_region() AND public.owns_row(s.created_by))
    );
$$;
REVOKE ALL ON FUNCTION public.can_view_sdm(uuid) FROM public;
REVOKE ALL ON FUNCTION public.can_edit_sdm(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.can_view_sdm(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_sdm(uuid) TO authenticated;

DROP POLICY IF EXISTS "lihat sdm_documents" ON public.sdm_documents;
CREATE POLICY "lihat sdm_documents" ON public.sdm_documents FOR SELECT TO authenticated USING (public.can_view_sdm(sdm_id));
DROP POLICY IF EXISTS "kelola sdm_documents" ON public.sdm_documents;
CREATE POLICY "kelola sdm_documents" ON public.sdm_documents FOR ALL TO authenticated
    USING (public.can_edit_sdm(sdm_id)) WITH CHECK (public.can_edit_sdm(sdm_id));

-- Storage (bucket privat "dokumen"): sdm/<doc_folder>/<berkas>
DROP POLICY IF EXISTS "dokumen: unggah sdm" ON storage.objects;
CREATE POLICY "dokumen: unggah sdm" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'dokumen' AND public.has_permission('sdm.manage')
        AND name ~* '^sdm/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$' AND owner = auth.uid());
DROP POLICY IF EXISTS "dokumen: baca sdm" ON storage.objects;
CREATE POLICY "dokumen: baca sdm" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'dokumen' AND name LIKE 'sdm/%' AND public.has_permission('sdm.manage') AND (
        owner = auth.uid() OR public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.sdm_tersertifikasi s WHERE s.doc_folder = split_part(name, '/', 2) AND s.region = public.my_region())));
DROP POLICY IF EXISTS "dokumen: hapus sdm" ON storage.objects;
CREATE POLICY "dokumen: hapus sdm" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'dokumen' AND name LIKE 'sdm/%' AND public.has_permission('sdm.manage') AND (
        owner = auth.uid() OR public.my_region() IS NULL
        OR EXISTS (SELECT 1 FROM public.sdm_tersertifikasi s WHERE s.doc_folder = split_part(name, '/', 2) AND s.region = public.my_region() AND public.owns_row(s.created_by))));

