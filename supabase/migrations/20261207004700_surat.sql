-- =============================================================
-- 4700: Daftar Surat (Surat-surat FONI DKI Jakarta), terpisah dari Arsip
--  - surat: satu baris per surat, kategori = tab spreadsheet (internal | eksternal | lainnya)
--    nomor surat = [nomor]/[sifat]/[jenis]/[org]/[bulan]/[tahun], mis. 026/B/SB/FONI-DKI/XI/2026
--  - surat_files: berkas surat (bucket privat dokumen, folder surat/<folder>/)
--  - hak baru surat.manage (bawaan: Admin Provinsi = true; peran lain false; superadmin selalu)
--  - site_settings "surat_sync": status sinkron dua arah dengan Google Sheets (ditulis server)
-- Butuh migrasi 4000 (humas) & 4400 (bendahara). Idempoten: aman dijalankan ulang.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.surat (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kategori     TEXT NOT NULL CHECK (kategori IN ('internal', 'eksternal', 'lainnya')),
    nomor        TEXT NOT NULL,                 -- nomor urut apa adanya, mis. "001"
    sifat        TEXT NOT NULL DEFAULT '',       -- A / B / C / MUSPROV-I, dsb.
    jenis        TEXT NOT NULL DEFAULT '',       -- kode jenis: SB, UN, SK, ... atau "-"
    org          TEXT NOT NULL DEFAULT 'FONI-DKI',
    bulan        TEXT NOT NULL DEFAULT '',       -- angka Romawi
    tahun        INTEGER,
    tanggal      DATE,                           -- tanggal keluar (bila bisa dibaca)
    tanggal_text TEXT,                           -- teks tanggal asli bila tidak bisa dibaca sebagai tanggal
    perihal      TEXT NOT NULL DEFAULT '',
    ditujukan    TEXT,
    instansi     TEXT,
    pic_kontak   TEXT,
    an_fu        TEXT,
    lampiran     TEXT,
    keterangan   TEXT,
    link_text    TEXT,
    link_url     TEXT,
    folder       UUID NOT NULL DEFAULT gen_random_uuid(),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by   UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS surat_kategori_tahun_idx ON public.surat (kategori, tahun, nomor);

CREATE TABLE IF NOT EXISTS public.surat_files (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    surat_id   UUID NOT NULL REFERENCES public.surat (id) ON DELETE CASCADE,
    path       TEXT NOT NULL,
    name       TEXT NOT NULL,
    size       INTEGER NOT NULL DEFAULT 0,
    mime       TEXT NOT NULL DEFAULT 'application/octet-stream',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS surat_files_surat_idx ON public.surat_files (surat_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.surat;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.surat FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.surat;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.surat FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.surat;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.surat FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();

ALTER TABLE public.surat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surat_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "hak surat.manage" ON public.surat;
CREATE POLICY "hak surat.manage" ON public.surat FOR ALL TO authenticated
    USING (public.has_permission('surat.manage')) WITH CHECK (public.has_permission('surat.manage'));
DROP POLICY IF EXISTS "hak surat.manage" ON public.surat_files;
CREATE POLICY "hak surat.manage" ON public.surat_files FOR ALL TO authenticated
    USING (public.has_permission('surat.manage')) WITH CHECK (public.has_permission('surat.manage'));

DROP POLICY IF EXISTS "dokumen: surat" ON storage.objects;
CREATE POLICY "dokumen: surat" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'dokumen' AND name LIKE 'surat/%' AND public.has_permission('surat.manage'))
    WITH CHECK (bucket_id = 'dokumen' AND public.has_permission('surat.manage')
        AND name ~* '^surat/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');

INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','surat.manage',true),
  ('humas','surat.manage',false),
  ('bendahara','surat.manage',false),
  ('cabang','surat.manage',false),
  ('klub','surat.manage',false)
ON CONFLICT (role, key) DO NOTHING;

INSERT INTO public.site_settings (key, value) VALUES ('surat_sync', '{"ok":null,"at":null,"error":null,"rows":0}'::jsonb)
ON CONFLICT (key) DO NOTHING;
