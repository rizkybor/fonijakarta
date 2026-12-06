-- =============================================================
-- 4300: Bendahara (Buku Kas) FONI DKI Jakarta
--  - kas_transactions: transaksi pemasukan/pengeluaran (sumber utama; disalin ke Google Sheets
--    "TABLE KAS - FONI DKI" tab "Buku Kas Master" oleh aplikasi setiap ada perubahan)
--  - kas_files: bukti/nota per transaksi (bucket privat dokumen, folder kas/<folder>/)
--  - hak baru kas.manage (bawaan: Admin Provinsi = true; Humas, Cabang, Klub = false; superadmin selalu)
--  - site_settings kunci "kas_sync": status sinkron terakhir (ditulis server dengan service role)
-- Butuh migrasi 4000 (peran humas). Idempoten: aman dijalankan ulang.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.kas_transactions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tanggal     DATE NOT NULL,
    tipe        TEXT NOT NULL CHECK (tipe IN ('pemasukan', 'pengeluaran')),
    kategori    TEXT NOT NULL,
    keterangan  TEXT NOT NULL,
    jumlah      NUMERIC(14, 0) NOT NULL CHECK (jumlah >= 0),
    pic         TEXT,
    nota_text   TEXT,                       -- isi kolom "Link Nota / Bukti" lama (hasil impor)
    folder      UUID NOT NULL DEFAULT gen_random_uuid(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS kas_transactions_tanggal_idx ON public.kas_transactions (tanggal, created_at);

CREATE TABLE IF NOT EXISTS public.kas_files (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES public.kas_transactions (id) ON DELETE CASCADE,
    path           TEXT NOT NULL,
    name           TEXT NOT NULL,
    size           INTEGER NOT NULL DEFAULT 0,
    mime           TEXT NOT NULL DEFAULT 'application/octet-stream',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kas_files_tx_idx ON public.kas_files (transaction_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.kas_transactions;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.kas_transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.kas_transactions;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.kas_transactions FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.kas_transactions;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.kas_transactions FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();

ALTER TABLE public.kas_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kas_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "hak kas.manage" ON public.kas_transactions;
CREATE POLICY "hak kas.manage" ON public.kas_transactions FOR ALL TO authenticated
    USING (public.has_permission('kas.manage')) WITH CHECK (public.has_permission('kas.manage'));
DROP POLICY IF EXISTS "hak kas.manage" ON public.kas_files;
CREATE POLICY "hak kas.manage" ON public.kas_files FOR ALL TO authenticated
    USING (public.has_permission('kas.manage')) WITH CHECK (public.has_permission('kas.manage'));

-- Bukti di bucket privat dokumen, folder kas/<uuid>/<nama acak>.<ext>
DROP POLICY IF EXISTS "dokumen: kas" ON storage.objects;
CREATE POLICY "dokumen: kas" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'dokumen' AND name LIKE 'kas/%' AND public.has_permission('kas.manage'))
    WITH CHECK (bucket_id = 'dokumen' AND public.has_permission('kas.manage')
        AND name ~* '^kas/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');

-- Hak akses
INSERT INTO public.role_permissions (role, key, allowed) VALUES
  ('admin','kas.manage',true),
  ('humas','kas.manage',false),
  ('cabang','kas.manage',false),
  ('klub','kas.manage',false)
ON CONFLICT (role, key) DO NOTHING;

-- Status sinkron (dibaca pemegang kas.manage lewat policy baca site_settings yang sudah publik; ditulis server)
INSERT INTO public.site_settings (key, value) VALUES ('kas_sync', '{"ok":null,"at":null,"error":null,"rows":0}'::jsonb)
ON CONFLICT (key) DO NOTHING;
