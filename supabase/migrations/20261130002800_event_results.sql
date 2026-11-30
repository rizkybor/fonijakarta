-- =============================================================
-- 2800: Hasil lomba event (publik)
--  - event_results: berkas hasil per event (PDF, gambar, Excel/CSV), dikelompokkan per label (kelas/kategori)
--  - bucket "hasil" publik, maks 2 MB per berkas, folder events/<event_id>/
--  - baca: publik; tulis: hak events.manage
-- =============================================================
CREATE TABLE IF NOT EXISTS public.event_results (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id   UUID NOT NULL REFERENCES public.events (id) ON DELETE CASCADE,
    path       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    size       INTEGER NOT NULL DEFAULT 0,
    mime       TEXT NOT NULL,
    label      TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS event_results_event_idx ON public.event_results (event_id, sort_order, created_at);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.event_results;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.event_results FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.event_results;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.event_results FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.event_results;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.event_results FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.event_results ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "publik baca event_results" ON public.event_results;
CREATE POLICY "publik baca event_results" ON public.event_results FOR SELECT USING (true);
DROP POLICY IF EXISTS "hak events.manage" ON public.event_results;
CREATE POLICY "hak events.manage" ON public.event_results FOR ALL TO authenticated
    USING (public.has_permission('events.manage')) WITH CHECK (public.has_permission('events.manage'));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('hasil', 'hasil', true, 2097152, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/csv',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "hasil: publik baca" ON storage.objects;
CREATE POLICY "hasil: publik baca" ON storage.objects FOR SELECT USING (bucket_id = 'hasil');
DROP POLICY IF EXISTS "hasil: kelola event" ON storage.objects;
CREATE POLICY "hasil: kelola event" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'hasil' AND public.has_permission('events.manage'))
    WITH CHECK (bucket_id = 'hasil' AND public.has_permission('events.manage')
        AND name ~* '^events/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|csv|xlsx?)$');
