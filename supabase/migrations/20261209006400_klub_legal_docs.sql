-- =============================================================
-- 6400: Dokumen legalitas klub
--  - Tabel klub_legal_docs: lampiran legalitas per klub (maks 5 berkas, ≤ 1 MB, PDF/JPG/PNG/WebP)
--  - Berkas di bucket privat "dokumen" pada legalitas/<klub_id>/<uuid>.<ext>
--  - Unggah & hapus: pengprov (semua klub) dan pengcab (klub di wilayahnya), lewat hak klub.manage
--  - Lihat: pengelola di atas + akun klub pemilik (hanya baca)
--  Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.klub_legal_docs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    klub_id     UUID NOT NULL REFERENCES public.klub (id) ON DELETE CASCADE,
    path        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    size        INT  NOT NULL,
    mime        TEXT NOT NULL,
    created_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ BEGIN
  ALTER TABLE public.klub_legal_docs ADD CONSTRAINT klub_legal_docs_size_check CHECK (size > 0 AND size <= 1048576);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.klub_legal_docs ADD CONSTRAINT klub_legal_docs_mime_check CHECK (mime IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.klub_legal_docs ADD CONSTRAINT klub_legal_docs_path_check CHECK (path = 'legalitas/' || klub_id::text || '/' || split_part(path, '/', 3));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS klub_legal_docs_klub_idx ON public.klub_legal_docs (klub_id);
COMMENT ON TABLE public.klub_legal_docs IS 'Dokumen legalitas klub (diunggah pengcab/pengprov; klub hanya melihat).';

-- Hak --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_manage_klub_legal(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.current_admin_role() IS DISTINCT FROM 'klub'
       AND public.has_permission('klub.manage')
       AND (public.my_region() IS NULL OR public.cabang_manages_klub(p_klub_id));
$$;
CREATE OR REPLACE FUNCTION public.can_view_klub_legal(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.can_manage_klub_legal(p_klub_id) OR p_klub_id = public.my_klub_id();
$$;
REVOKE ALL ON FUNCTION public.can_manage_klub_legal(UUID) FROM public, anon;
REVOKE ALL ON FUNCTION public.can_view_klub_legal(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_klub_legal(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_klub_legal(UUID) TO authenticated;

-- Batas jumlah berkas per klub ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_klub_legal_count()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('klub_legal:' || NEW.klub_id::text));
    IF (SELECT count(*) FROM public.klub_legal_docs WHERE klub_id = NEW.klub_id) >= 5 THEN
        RAISE EXCEPTION 'LEGAL_LIMIT: maksimal 5 dokumen legalitas per klub.';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_klub_legal_count ON public.klub_legal_docs;
CREATE TRIGGER trg_guard_klub_legal_count BEFORE INSERT ON public.klub_legal_docs
    FOR EACH ROW EXECUTE FUNCTION public.guard_klub_legal_count();

-- RLS tabel ----------------------------------------------------------------------
ALTER TABLE public.klub_legal_docs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.klub_legal_docs FROM anon;
GRANT SELECT, INSERT, DELETE ON public.klub_legal_docs TO authenticated;
DROP POLICY IF EXISTS "legalitas: lihat" ON public.klub_legal_docs;
CREATE POLICY "legalitas: lihat" ON public.klub_legal_docs FOR SELECT TO authenticated
    USING (public.can_view_klub_legal(klub_id));
DROP POLICY IF EXISTS "legalitas: tambah" ON public.klub_legal_docs;
CREATE POLICY "legalitas: tambah" ON public.klub_legal_docs FOR INSERT TO authenticated
    WITH CHECK (public.can_manage_klub_legal(klub_id));
DROP POLICY IF EXISTS "legalitas: hapus" ON public.klub_legal_docs;
CREATE POLICY "legalitas: hapus" ON public.klub_legal_docs FOR DELETE TO authenticated
    USING (public.can_manage_klub_legal(klub_id));

-- RLS storage (bucket dokumen, folder legalitas/<klub_id>/) -------------------------
DROP POLICY IF EXISTS "dokumen: legalitas unggah" ON storage.objects;
CREATE POLICY "dokumen: legalitas unggah" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'dokumen'
        AND name ~* '^legalitas/[a-f0-9-]{36}/[a-f0-9-]{36}\.(pdf|jpe?g|png|webp)$'
        AND public.can_manage_klub_legal(((storage.foldername(name))[2])::uuid)
    );
DROP POLICY IF EXISTS "dokumen: legalitas lihat" ON storage.objects;
CREATE POLICY "dokumen: legalitas lihat" ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'dokumen' AND name LIKE 'legalitas/%'
        AND (storage.foldername(name))[2] ~* '^[a-f0-9-]{36}$'
        AND public.can_view_klub_legal(((storage.foldername(name))[2])::uuid)
    );
DROP POLICY IF EXISTS "dokumen: legalitas hapus" ON storage.objects;
CREATE POLICY "dokumen: legalitas hapus" ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'dokumen' AND name LIKE 'legalitas/%'
        AND (storage.foldername(name))[2] ~* '^[a-f0-9-]{36}$'
        AND public.can_manage_klub_legal(((storage.foldername(name))[2])::uuid)
    );
