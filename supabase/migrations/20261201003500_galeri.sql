-- =============================================================
-- 3500: Galeri DKI (album foto per kegiatan)
--  - galeri_kegiatan: satu baris = satu kegiatan (album)
--      kind: kejuaraan | latihan | workshop | mini_event | lainnya
--      is_prestasi + achievement: tandai album prestasi (mis. "Juara Umum · 6 emas")
--      photos (JSONB array): [{ url, caption }] berurutan; cover = foto sampul (bawaan: foto pertama)
--  - Publik membaca album yang diterbitkan; kelola lewat hak galeri.manage (bawaan: admin).
--  - Foto disimpan di bucket media/galeri (unggah dibatasi Pengurus Provinsi oleh policy bucket).
-- =============================================================
CREATE TABLE IF NOT EXISTS public.galeri_kegiatan (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug         TEXT NOT NULL UNIQUE,
    title        TEXT NOT NULL,
    kind         TEXT NOT NULL DEFAULT 'lainnya',
    is_prestasi  BOOLEAN NOT NULL DEFAULT false,
    achievement  TEXT,
    event_date   DATE,
    location     TEXT,
    description  TEXT,
    cover        TEXT,
    photos       JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT galeri_kind_check CHECK (kind IN ('kejuaraan', 'latihan', 'workshop', 'mini_event', 'lainnya')),
    CONSTRAINT galeri_photos_array CHECK (jsonb_typeof(photos) = 'array'),
    CONSTRAINT galeri_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
CREATE INDEX IF NOT EXISTS galeri_kegiatan_date_idx ON public.galeri_kegiatan (event_date DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS galeri_kegiatan_kind_idx ON public.galeri_kegiatan (kind);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.galeri_kegiatan;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.galeri_kegiatan FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.galeri_kegiatan;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.galeri_kegiatan FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.galeri_kegiatan;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.galeri_kegiatan FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();

ALTER TABLE public.galeri_kegiatan ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "publik baca galeri" ON public.galeri_kegiatan;
CREATE POLICY "publik baca galeri" ON public.galeri_kegiatan FOR SELECT TO anon, authenticated
    USING (is_published OR public.has_permission('galeri.manage'));
DROP POLICY IF EXISTS "hak galeri.manage" ON public.galeri_kegiatan;
CREATE POLICY "hak galeri.manage" ON public.galeri_kegiatan FOR ALL TO authenticated
    USING (public.has_permission('galeri.manage')) WITH CHECK (public.has_permission('galeri.manage'));
GRANT SELECT ON public.galeri_kegiatan TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.galeri_kegiatan TO authenticated;

-- Hak baru: bawaan admin (provinsi). Cabang/klub bisa diberi oleh superadmin di Peran & hak,
-- namun unggah foto ke bucket media tetap dibatasi policy bucket (Pengurus Provinsi).
INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin', 'galeri.manage', true), ('cabang', 'galeri.manage', false), ('klub', 'galeri.manage', false)
ON CONFLICT (role, key) DO NOTHING;
