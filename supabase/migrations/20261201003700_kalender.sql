-- =============================================================
-- 3700: Kalender kegiatan (halaman /events)
--  - kalender_kegiatan: agenda tambahan selain tabel events
--      kind: kompetisi | latihan | workshop | rapat | pendaftaran | libur | lainnya
--      starts_on/ends_on (DATE), start_time/end_time opsional (agenda berjam)
--  - Pengaturan tampilan di site_settings key 'kalender'
--      {enabled, title, description, show_events, kinds[]}
--  - Dikelola Pengurus Provinsi lewat hak events.manage; publik membaca agenda yang diterbitkan.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.kalender_kegiatan (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        TEXT NOT NULL,
    kind         TEXT NOT NULL DEFAULT 'lainnya',
    starts_on    DATE NOT NULL,
    ends_on      DATE,
    start_time   TIME,
    end_time     TIME,
    location     TEXT,
    link         TEXT,
    notes        TEXT,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT kalender_kind_check CHECK (kind IN ('kompetisi', 'latihan', 'workshop', 'rapat', 'pendaftaran', 'libur', 'lainnya')),
    CONSTRAINT kalender_dates_check CHECK (ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS kalender_kegiatan_starts_idx ON public.kalender_kegiatan (starts_on);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.kalender_kegiatan;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.kalender_kegiatan FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.kalender_kegiatan;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.kalender_kegiatan FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.kalender_kegiatan;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.kalender_kegiatan FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();

ALTER TABLE public.kalender_kegiatan ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "publik baca kalender" ON public.kalender_kegiatan;
CREATE POLICY "publik baca kalender" ON public.kalender_kegiatan FOR SELECT TO anon, authenticated
    USING (is_published OR public.has_permission('events.manage'));
DROP POLICY IF EXISTS "hak events.manage kalender" ON public.kalender_kegiatan;
CREATE POLICY "hak events.manage kalender" ON public.kalender_kegiatan FOR ALL TO authenticated
    USING (public.has_permission('events.manage')) WITH CHECK (public.has_permission('events.manage'));
GRANT SELECT ON public.kalender_kegiatan TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.kalender_kegiatan TO authenticated;

-- Pengaturan kalender di site_settings: boleh diubah pemegang events.manage (hanya key 'kalender')
DROP POLICY IF EXISTS "hak events.manage kalender setting" ON public.site_settings;
CREATE POLICY "hak events.manage kalender setting" ON public.site_settings FOR ALL TO authenticated
    USING (key = 'kalender' AND public.has_permission('events.manage'))
    WITH CHECK (key = 'kalender' AND public.has_permission('events.manage'));
