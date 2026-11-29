-- =============================================================
-- 0700: Tabel pengurus & partners (sebelumnya hardcoded di src/lib/dummyData.ts)
--  - pengurus: struktur kepengurusan di halaman Profil
--  - partners: logo pendukung di beranda (kind='partner') dan
--              sponsor di sidebar Berita (kind='sponsor')
-- Seed hanya dimasukkan bila tabel masih kosong.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.pengurus (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level      TEXT NOT NULL,              -- kelompok, mis. "Ketua Umum", "Bidang Kompetisi"
    name       TEXT NOT NULL,
    position   TEXT NOT NULL,              -- jabatan, mis. "Kepala Bidang"
    sort_order INTEGER NOT NULL DEFAULT 0, -- urutan tampil (kelompok & anggota)
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.partners (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind       TEXT NOT NULL CHECK (kind IN ('partner', 'sponsor')),
    name       TEXT NOT NULL,
    logo       TEXT,                       -- URL logo (wajib untuk partner, opsional sponsor)
    link       TEXT,
    tier       TEXT,                       -- sponsor: platinum/gold/silver
    is_active  BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pengurus_sort_idx ON public.pengurus (sort_order);
CREATE INDEX IF NOT EXISTS partners_kind_idx ON public.partners (kind, is_active, sort_order);

-- RLS: baca publik, tulis admin (pola sama dengan tabel lain)
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['pengurus', 'partners'] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('DROP POLICY IF EXISTS "Izinkan semua orang membaca %s" ON public.%I', t, t);
        EXECUTE format('CREATE POLICY "Izinkan semua orang membaca %s" ON public.%I FOR SELECT USING (true)', t, t);
        EXECUTE format('DROP POLICY IF EXISTS "admin tulis %s" ON public.%I', t, t);
        EXECUTE format('CREATE POLICY "admin tulis %s" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t, t);
        EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t);
    END LOOP;
END $$;

-- Seed pengurus (dari dummyData.ts). sort_order = urutan kelompok*100 + urutan anggota.
INSERT INTO public.pengurus (level, name, position, sort_order)
SELECT * FROM (VALUES
  ('Pelindung', 'Gubernur DKI Jakarta', 'Pelindung', 101),
  ('Pelindung', 'KORMI DKI Jakarta', 'Pelindung', 102),
  ('Pelindung', 'Dispora DKI Jakarta', 'Pelindung', 103),
  ('Pelindung', 'Pangdam Jayakarta', 'Pelindung', 104),
  ('Pelindung', 'Kapolda Metro Jaya', 'Pelindung', 105),
  ('Pembina', 'Zulham Peliang', 'Dewan Pembina', 201),
  ('Penasehat', 'Ade Tri Nugraha', 'Dewan Penasehat', 301),
  ('Penasehat', 'Rudy Kurniawan', 'Dewan Penasehat', 302),
  ('Ketua Umum', 'Fauzi Umar, S.Ikom', 'Ketua Umum', 401),
  ('Ketua Harian', 'M. Sanusi', 'Ketua Harian', 501),
  ('Sekretaris & Bendahara', 'Rizky Ajie Kurniawan', 'Sekretaris Umum', 601),
  ('Sekretaris & Bendahara', 'Nabilah Rahayu', 'Wakil Sekretaris Umum', 602),
  ('Sekretaris & Bendahara', 'Tatu Inggit Setiawan', 'Bendahara', 603),
  ('Sekretaris & Bendahara', 'Ronaldo Muda', 'Wakil Bendahara', 604),
  ('Bidang Organisasi & Hukum', 'Yuga Prasetyo', 'Kepala Bidang', 701),
  ('Bidang Organisasi & Hukum', 'Agung Nugraha', 'Wakil Bidang', 702),
  ('Bidang Humas & Kemitraan Media', 'Ferry Kamaludin', 'Kepala Bidang', 801),
  ('Bidang Humas & Kemitraan Media', 'Yuniar Chandra Ningtyas', 'Wakil Bidang', 802),
  ('Bidang Kemitraan & Pemasaran', 'Fahri Apriyanto', 'Kepala Bidang', 901),
  ('Bidang Kemitraan & Pemasaran', 'Mira Kusuma', 'Wakil Bidang', 902),
  ('Bidang Pemetaan & Desain Lintasan', 'Ariyandi Subekti', 'Kepala Bidang', 1001),
  ('Bidang Pemetaan & Desain Lintasan', 'Muhammad Fajrialdy', 'Wakil Bidang', 1002),
  ('Bidang Teknis Pencatatan Waktu & Data Lomba', 'Aldi Pratama Putra', 'Kepala Bidang', 1101),
  ('Bidang Teknis Pencatatan Waktu & Data Lomba', 'Fadilah Akbar', 'Wakil Bidang', 1102),
  ('Bidang Kompetisi', 'Fajar Tri Saputra', 'Kepala Bidang', 1201),
  ('Bidang Kompetisi', 'M. Mahfudz Azalli', 'Wakil Bidang', 1202),
  ('Bidang Pembinaan Prestasi', 'Ilham Oktowijaya', 'Kepala Bidang', 1301),
  ('Bidang Pembinaan Prestasi', 'Dapot Mangido Tua', 'Wakil Bidang I', 1302),
  ('Bidang Pembinaan Prestasi', 'Andy Saputra', 'Wakil Bidang II', 1303),
  ('Bidang Konservasi', 'Hery Yohannes', 'Kepala Bidang', 1401),
  ('Bidang Konservasi', 'Arjun Rampal', 'Wakil Bidang', 1402),
  ('Bidang Dokumentasi & Publikasi', 'Aviv Fajar', 'Kepala Bidang', 1501),
  ('Bidang Dokumentasi & Publikasi', 'Farhani Fazidah', 'Wakil Bidang I', 1502),
  ('Bidang Dokumentasi & Publikasi', 'Adisa Azzahra', 'Wakil Bidang II', 1503),
  ('Bidang Wisata & Petualangan', 'Satrio Hutomo', 'Kepala Bidang', 1601),
  ('Bidang Wisata & Petualangan', 'M. Umar Maaruf', 'Wakil Bidang', 1602)
) AS v(level, name, position, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.pengurus);

-- Seed partners & sponsor (logo partner masih file statis di /public/logo)
INSERT INTO public.partners (kind, name, logo, link, tier, sort_order)
SELECT * FROM (VALUES
  ('partner', 'Federasi Orienteering Nasional Indonesia', '/logo/supported-logo-foninasional.svg', NULL, NULL, 1),
  ('partner', 'DISPORA DKI Jakarta', '/logo/supported-logo-dispora.svg', NULL, NULL, 2),
  ('partner', 'KORMI DKI Jakarta', '/logo/supported-logo-kormi.svg', NULL, NULL, 3),
  ('sponsor', 'Open Sponsor', NULL, NULL, 'platinum', 1),
  ('sponsor', 'Open Sponsor', NULL, NULL, 'gold', 2),
  ('sponsor', 'Open Sponsor', NULL, NULL, 'gold', 3),
  ('sponsor', 'Open Sponsor', NULL, NULL, 'silver', 4)
) AS v(kind, name, logo, link, tier, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.partners);

-- Izinkan SVG di bucket media (untuk logo mitra)
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
WHERE id = 'media';
