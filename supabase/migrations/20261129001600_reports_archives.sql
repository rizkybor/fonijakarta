-- =============================================================
-- 1600: Laporan berjenjang + Arsip FONI DKI Jakarta
--  Laporan: klub -> cabang (wilayah klub); cabang -> provinsi; provinsi -> Pengurus Pusat
--  Arsip  : dokumen organisasi, khusus Pengurus Provinsi
-- =============================================================

-- 1) Laporan -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type           TEXT NOT NULL CHECK (type IN ('monthly', 'activity', 'annual', 'special')),
    title          TEXT NOT NULL,
    period_start   DATE NOT NULL,
    period_end     DATE NOT NULL,
    summary        TEXT NOT NULL,                              -- ringkasan eksekutif
    sections       JSONB NOT NULL DEFAULT '{}'::jsonb,         -- kegiatan, prestasi, kendala, rencana, keuangan
    metrics        JSONB NOT NULL DEFAULT '{}'::jsonb,         -- angka: atlet aktif, kegiatan, dsb
    folder         TEXT NOT NULL UNIQUE,                       -- lampiran: laporan/<folder>/
    status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'revision', 'reviewed')),
    submitted_by   UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    submitter_role TEXT NOT NULL CHECK (submitter_role IN ('klub', 'cabang', 'provinsi')),
    klub_id        UUID REFERENCES public.klub (id) ON DELETE SET NULL,
    region         TEXT,                                       -- wilayah asal (klub/cabang); NULL untuk provinsi
    target_level   TEXT NOT NULL CHECK (target_level IN ('cabang', 'provinsi', 'pusat')),
    submitted_at   TIMESTAMPTZ,
    reviewed_by    UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    reviewed_at    TIMESTAMPTZ,
    review_note    TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT reports_period_check CHECK (period_end >= period_start)
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status, target_level, region);
CREATE INDEX IF NOT EXISTS reports_submitter_idx ON public.reports (submitted_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.report_files (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES public.reports (id) ON DELETE CASCADE,
    path      TEXT NOT NULL UNIQUE,
    name      TEXT NOT NULL,
    size      INTEGER NOT NULL CHECK (size > 0 AND size <= 1572864),
    mime      TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS report_files_report_idx ON public.report_files (report_id);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.reports;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.can_review_report(p_target TEXT, p_region TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR (p_target = 'cabang' AND public.my_region() = p_region);
$$;
CREATE OR REPLACE FUNCTION public.can_view_report(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.reports r WHERE r.id = p_id AND (r.submitted_by = auth.uid() OR public.can_review_report(r.target_level, r.region)));
$$;
CREATE OR REPLACE FUNCTION public.can_view_report_folder(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.reports r WHERE r.folder = p_folder AND (r.submitted_by = auth.uid() OR public.can_review_report(r.target_level, r.region)));
$$;
DO $$ DECLARE f TEXT; BEGIN
  FOREACH f IN ARRAY ARRAY['can_review_report(text,text)', 'can_view_report(uuid)', 'can_view_report_folder(text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rpt: lihat" ON public.reports;
CREATE POLICY "rpt: lihat" ON public.reports FOR SELECT TO authenticated
    USING (submitted_by = auth.uid() OR public.can_review_report(target_level, region));
DROP POLICY IF EXISTS "rpt: buat" ON public.reports;
CREATE POLICY "rpt: buat" ON public.reports FOR INSERT TO authenticated
    WITH CHECK (submitted_by = auth.uid() AND status IN ('draft', 'submitted') AND (
        (submitter_role = 'klub' AND target_level = 'cabang' AND klub_id = public.my_klub_id()
         AND region = (SELECT k.region FROM public.klub k WHERE k.id = public.my_klub_id()))
     OR (submitter_role = 'cabang' AND target_level = 'provinsi' AND region = public.my_region() AND klub_id IS NULL)
     OR (submitter_role = 'provinsi' AND target_level = 'pusat' AND public.is_admin() AND klub_id IS NULL AND region IS NULL)
    ));
-- Pembuat boleh mengubah selama draft/revision/submitted-belum-ditinjau; tidak bisa mengubah status jadi reviewed
DROP POLICY IF EXISTS "rpt: pembuat ubah" ON public.reports;
CREATE POLICY "rpt: pembuat ubah" ON public.reports FOR UPDATE TO authenticated
    USING (submitted_by = auth.uid() AND status IN ('draft', 'revision', 'submitted'))
    WITH CHECK (submitted_by = auth.uid() AND status IN ('draft', 'submitted'));
DROP POLICY IF EXISTS "rpt: pembuat hapus" ON public.reports;
CREATE POLICY "rpt: pembuat hapus" ON public.reports FOR DELETE TO authenticated
    USING (submitted_by = auth.uid() AND status IN ('draft', 'revision'));
DROP POLICY IF EXISTS "rptfile: lihat" ON public.report_files;
CREATE POLICY "rptfile: lihat" ON public.report_files FOR SELECT TO authenticated USING (public.can_view_report(report_id));
DROP POLICY IF EXISTS "rptfile: pembuat kelola" ON public.report_files;
CREATE POLICY "rptfile: pembuat kelola" ON public.report_files FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.reports r WHERE r.id = report_id AND r.submitted_by = auth.uid() AND r.status IN ('draft', 'revision', 'submitted')))
    WITH CHECK (EXISTS (SELECT 1 FROM public.reports r WHERE r.id = report_id AND r.submitted_by = auth.uid() AND r.status IN ('draft', 'revision', 'submitted')));

-- Storage laporan/<folder>/...
DROP POLICY IF EXISTS "dokumen: unggah laporan" ON storage.objects;
CREATE POLICY "dokumen: unggah laporan" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'dokumen' AND public.current_admin_role() IN ('klub', 'cabang', 'admin', 'superadmin')
        AND name ~* '^laporan/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$' AND owner = auth.uid());
DROP POLICY IF EXISTS "dokumen: baca laporan" ON storage.objects;
CREATE POLICY "dokumen: baca laporan" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'dokumen' AND name LIKE 'laporan/%' AND (owner = auth.uid() OR public.can_view_report_folder((storage.foldername(name))[2])));

-- Tinjau laporan
CREATE OR REPLACE FUNCTION public.review_report(p_id UUID, p_decision TEXT, p_note TEXT DEFAULT NULL)
RETURNS public.reports LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.reports;
BEGIN
    IF p_decision NOT IN ('reviewed', 'revision') THEN RAISE EXCEPTION 'Keputusan tidak valid'; END IF;
    SELECT * INTO r FROM public.reports WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Laporan tidak ditemukan'; END IF;
    IF r.status <> 'submitted' THEN RAISE EXCEPTION 'Laporan belum dikirim atau sudah ditinjau'; END IF;
    IF NOT public.can_review_report(r.target_level, r.region) THEN RAISE EXCEPTION 'Tidak berwenang meninjau laporan ini'; END IF;
    IF p_decision = 'revision' AND COALESCE(trim(p_note), '') = '' THEN RAISE EXCEPTION 'Catatan wajib diisi untuk permintaan perbaikan'; END IF;
    UPDATE public.reports SET status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note WHERE id = p_id RETURNING * INTO r;
    RETURN r;
END;
$$;
REVOKE ALL ON FUNCTION public.review_report(uuid, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.review_report(uuid, text, text) TO authenticated;

-- Notifikasi laporan
CREATE OR REPLACE FUNCTION public.trg_report_notify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE href TEXT := '/admin/laporan/' || NEW.id; asal TEXT;
BEGIN
    asal := CASE NEW.submitter_role WHEN 'klub' THEN 'klub ' || COALESCE((SELECT name FROM public.klub WHERE id = NEW.klub_id), '') WHEN 'cabang' THEN 'Pengurus Cabang ' || COALESCE(NEW.region, '') ELSE 'Pengurus Provinsi' END;
    IF (TG_OP = 'INSERT' AND NEW.status = 'submitted') OR (TG_OP = 'UPDATE' AND NEW.status = 'submitted' AND OLD.status IS DISTINCT FROM 'submitted') THEN
        IF NEW.target_level <> 'pusat' THEN
            PERFORM public.notify_users(public.submission_reviewers(NEW.target_level, NEW.region),
                'Laporan masuk: ' || NEW.title, 'Dari ' || asal || '. Perlu ditinjau.', href, 'info');
        END IF;
    ELSIF TG_OP = 'UPDATE' AND NEW.status IN ('reviewed', 'revision') AND OLD.status IS DISTINCT FROM NEW.status THEN
        PERFORM public.notify_users(ARRAY[NEW.submitted_by],
            CASE NEW.status WHEN 'reviewed' THEN 'Laporan diterima: ' ELSE 'Laporan perlu perbaikan: ' END || NEW.title,
            COALESCE(NEW.review_note, ''), href, CASE NEW.status WHEN 'reviewed' THEN 'success' ELSE 'warning' END);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_report_notify ON public.reports;
CREATE TRIGGER trg_report_notify AFTER INSERT OR UPDATE OF status ON public.reports FOR EACH ROW EXECUTE FUNCTION public.trg_report_notify();

-- 2) Arsip (khusus Pengurus Provinsi) ---------------------------------------
CREATE TABLE IF NOT EXISTS public.archives (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (category IN ('sk', 'surat_masuk', 'surat_keluar', 'notulen', 'proposal', 'laporan', 'keuangan', 'legal', 'kerjasama', 'dokumentasi', 'lainnya')),
    doc_number      TEXT,                        -- nomor surat / SK
    doc_date        DATE,                        -- tanggal dokumen
    issuer          TEXT,                        -- penerbit / pengirim
    recipient       TEXT,                        -- tujuan / penerima
    description     TEXT,
    tags            TEXT[] NOT NULL DEFAULT '{}',
    confidentiality TEXT NOT NULL DEFAULT 'internal' CHECK (confidentiality IN ('internal', 'rahasia')),
    folder          TEXT NOT NULL UNIQUE,        -- arsip/<folder>/
    created_by      UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS archives_cat_date_idx ON public.archives (category, doc_date DESC);
CREATE TABLE IF NOT EXISTS public.archive_files (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    archive_id UUID NOT NULL REFERENCES public.archives (id) ON DELETE CASCADE,
    path       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    size       INTEGER NOT NULL CHECK (size > 0 AND size <= 1572864),
    mime       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS archive_files_archive_idx ON public.archive_files (archive_id);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.archives;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.archives FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.archive_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin kelola archives" ON public.archives;
CREATE POLICY "admin kelola archives" ON public.archives FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "admin kelola archive_files" ON public.archive_files;
CREATE POLICY "admin kelola archive_files" ON public.archive_files FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "dokumen: admin arsip" ON storage.objects;
CREATE POLICY "dokumen: admin arsip" ON storage.objects FOR ALL TO authenticated
    USING (bucket_id = 'dokumen' AND public.is_admin() AND name LIKE 'arsip/%')
    WITH CHECK (bucket_id = 'dokumen' AND public.is_admin() AND name ~* '^arsip/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');

-- 3) Profil sesi: hitung laporan menunggu tinjauan -----------------------------
CREATE OR REPLACE FUNCTION public.my_admin_profile()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE WHEN a.user_id IS NULL THEN NULL ELSE jsonb_build_object(
        'role', a.role, 'region', a.region, 'klub_id', a.klub_id, 'klub_name', k.name,
        'pending_count', (SELECT count(*) FROM public.change_requests cr LEFT JOIN public.klub kk ON kk.id = cr.klub_id
            WHERE cr.status = 'pending' AND (a.role IN ('superadmin','admin') OR (a.role = 'cabang' AND kk.region = a.region))),
        'submission_count', (SELECT count(*) FROM public.submissions s WHERE s.status = 'pending'
            AND ((a.role IN ('superadmin','admin')) OR (a.role = 'cabang' AND s.target_level = 'cabang' AND s.region = a.region))),
        'report_count', (SELECT count(*) FROM public.reports r WHERE r.status = 'submitted' AND r.submitted_by <> a.user_id
            AND ((a.role IN ('superadmin','admin') AND r.target_level IN ('provinsi','cabang')) OR (a.role = 'cabang' AND r.target_level = 'cabang' AND r.region = a.region))),
        'unread_count', (SELECT count(*) FROM public.notifications n WHERE n.user_id = a.user_id AND n.read_at IS NULL)
    ) END
    FROM (SELECT auth.uid() AS uid) u LEFT JOIN public.admin_users a ON a.user_id = u.uid LEFT JOIN public.klub k ON k.id = a.klub_id;
$$;
