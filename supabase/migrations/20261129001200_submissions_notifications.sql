-- =============================================================
-- 1200: Pengajuan umum (submissions) + lampiran + notifikasi
--  Alur berjenjang: klub -> cabang (wilayah klub); cabang -> provinsi.
--  Status: pending -> approved | rejected | revision (minta perbaikan) -> pending lagi.
--  Lampiran disimpan di bucket privat "dokumen" (maks 1,5 MB/file), diakses via signed URL.
-- =============================================================

-- 1) Tabel ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type           TEXT NOT NULL CHECK (type IN ('event_proposal', 'map_proposal', 'certification', 'general')),
    title          TEXT NOT NULL,
    description    TEXT NOT NULL,
    data           JSONB NOT NULL DEFAULT '{}'::jsonb,       -- field khusus per jenis
    priority       TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
    due_date       DATE,
    folder         TEXT NOT NULL UNIQUE,                     -- folder lampiran di bucket dokumen: pengajuan/<folder>/
    status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'revision', 'approved', 'rejected')),
    submitted_by   UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    submitter_role TEXT NOT NULL CHECK (submitter_role IN ('klub', 'cabang')),
    klub_id        UUID REFERENCES public.klub (id) ON DELETE SET NULL,
    region         TEXT NOT NULL,                            -- wilayah asal (untuk routing ke cabang)
    target_level   TEXT NOT NULL CHECK (target_level IN ('cabang', 'provinsi')),
    reviewed_by    UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    reviewed_at    TIMESTAMPTZ,
    review_note    TEXT,
    submitted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),       -- diperbarui saat diajukan ulang
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON public.submissions (status, target_level, region);
CREATE INDEX IF NOT EXISTS submissions_submitter_idx ON public.submissions (submitted_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.submission_files (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES public.submissions (id) ON DELETE CASCADE,
    path          TEXT NOT NULL UNIQUE,                      -- path objek di bucket dokumen
    name          TEXT NOT NULL,                             -- nama asli untuk ditampilkan
    size          INTEGER NOT NULL CHECK (size > 0 AND size <= 1572864),
    mime          TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submission_files_sub_idx ON public.submission_files (submission_id);

CREATE TABLE IF NOT EXISTS public.notifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    body       TEXT,
    href       TEXT,
    kind       TEXT NOT NULL DEFAULT 'info',                 -- info | success | warning
    read_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, read_at, created_at DESC);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.submissions;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2) Fungsi cakupan --------------------------------------------------------
-- Apakah user saat ini peninjau untuk pengajuan ini?
CREATE OR REPLACE FUNCTION public.can_review_submission(p_target TEXT, p_region TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (p_target = 'provinsi' AND public.is_admin())
        OR (p_target = 'cabang' AND public.my_region() = p_region)
        OR public.is_admin();  -- provinsi juga boleh melihat/meninjau pengajuan level cabang
$$;
CREATE OR REPLACE FUNCTION public.can_view_submission(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.submissions s
        WHERE s.id = p_id AND (s.submitted_by = auth.uid() OR public.can_review_submission(s.target_level, s.region))
    );
$$;
CREATE OR REPLACE FUNCTION public.can_view_submission_folder(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.submissions s
        WHERE s.folder = p_folder AND (s.submitted_by = auth.uid() OR public.can_review_submission(s.target_level, s.region))
    );
$$;
DO $$ DECLARE f TEXT; BEGIN
  FOREACH f IN ARRAY ARRAY['can_review_submission(text,text)', 'can_view_submission(uuid)', 'can_view_submission_folder(text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

-- 3) RLS -------------------------------------------------------------------
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sub: lihat" ON public.submissions;
CREATE POLICY "sub: lihat" ON public.submissions FOR SELECT TO authenticated
    USING (submitted_by = auth.uid() OR public.can_review_submission(target_level, region));

-- Pengaju: klub (target cabang, wilayah = wilayah klubnya) atau cabang (target provinsi, wilayah = wilayahnya)
DROP POLICY IF EXISTS "sub: ajukan" ON public.submissions;
CREATE POLICY "sub: ajukan" ON public.submissions FOR INSERT TO authenticated
    WITH CHECK (
        submitted_by = auth.uid() AND status = 'pending' AND (
            (submitter_role = 'klub' AND target_level = 'cabang' AND klub_id = public.my_klub_id()
             AND region = (SELECT k.region FROM public.klub k WHERE k.id = public.my_klub_id()))
         OR (submitter_role = 'cabang' AND target_level = 'provinsi' AND region = public.my_region() AND klub_id IS NULL)
        )
    );

-- Pengaju boleh mengubah/mengajukan ulang selama belum diputus (pending/revision); tidak bisa mengubah status jadi approved/rejected
DROP POLICY IF EXISTS "sub: pengaju ubah" ON public.submissions;
CREATE POLICY "sub: pengaju ubah" ON public.submissions FOR UPDATE TO authenticated
    USING (submitted_by = auth.uid() AND status IN ('pending', 'revision'))
    WITH CHECK (submitted_by = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "sub: pengaju hapus" ON public.submissions;
CREATE POLICY "sub: pengaju hapus" ON public.submissions FOR DELETE TO authenticated
    USING (submitted_by = auth.uid() AND status IN ('pending', 'revision'));

DROP POLICY IF EXISTS "subfile: lihat" ON public.submission_files;
CREATE POLICY "subfile: lihat" ON public.submission_files FOR SELECT TO authenticated USING (public.can_view_submission(submission_id));
DROP POLICY IF EXISTS "subfile: pengaju kelola" ON public.submission_files;
CREATE POLICY "subfile: pengaju kelola" ON public.submission_files FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND s.submitted_by = auth.uid() AND s.status IN ('pending', 'revision')))
    WITH CHECK (EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND s.submitted_by = auth.uid() AND s.status IN ('pending', 'revision')));

DROP POLICY IF EXISTS "notif: milik sendiri" ON public.notifications;
CREATE POLICY "notif: milik sendiri" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "notif: tandai dibaca" ON public.notifications;
CREATE POLICY "notif: tandai dibaca" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "notif: hapus sendiri" ON public.notifications;
CREATE POLICY "notif: hapus sendiri" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 4) Bucket privat "dokumen" (1,5 MB per file) --------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('dokumen', 'dokumen', false, 1572864,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
              'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Unggah: akun klub/cabang/provinsi ke pengajuan/<folder>/<uuid>.<ext>; folder dibuat klien sebelum pengajuan disimpan
DROP POLICY IF EXISTS "dokumen: unggah pengajuan" ON storage.objects;
CREATE POLICY "dokumen: unggah pengajuan" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'dokumen'
        AND public.current_admin_role() IN ('klub', 'cabang', 'admin', 'superadmin')
        AND name ~* '^pengajuan/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$'
        AND owner = auth.uid()
    );
-- Baca: pengaju atau peninjau pengajuan terkait; pemilik objek selalu boleh (untuk pratinjau sebelum pengajuan tersimpan)
DROP POLICY IF EXISTS "dokumen: baca pengajuan" ON storage.objects;
CREATE POLICY "dokumen: baca pengajuan" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'dokumen' AND (owner = auth.uid() OR public.can_view_submission_folder((storage.foldername(name))[2])));
DROP POLICY IF EXISTS "dokumen: hapus milik sendiri" ON storage.objects;
CREATE POLICY "dokumen: hapus milik sendiri" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'dokumen' AND owner = auth.uid());

-- 5) Notifikasi otomatis ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_users(p_user_ids UUID[], p_title TEXT, p_body TEXT, p_href TEXT, p_kind TEXT DEFAULT 'info')
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT DISTINCT u, p_title, p_body, p_href, p_kind FROM unnest(p_user_ids) AS u WHERE u IS NOT NULL;
$$;

-- Peninjau untuk sebuah pengajuan: cabang wilayah (target cabang) atau semua akun provinsi (target provinsi)
CREATE OR REPLACE FUNCTION public.submission_reviewers(p_target TEXT, p_region TEXT)
RETURNS UUID[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(array_agg(user_id), '{}')
    FROM public.admin_users
    WHERE (p_target = 'cabang' AND role = 'cabang' AND region = p_region)
       OR (p_target = 'provinsi' AND role IN ('superadmin', 'admin'));
$$;

CREATE OR REPLACE FUNCTION public.trg_submission_notify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    href TEXT := '/admin/pengajuan/' || NEW.id;
    label TEXT := CASE NEW.type WHEN 'event_proposal' THEN 'Pengajuan event' WHEN 'map_proposal' THEN 'Pengajuan peta'
                                WHEN 'certification' THEN 'Pengajuan sertifikasi' ELSE 'Pengajuan' END;
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.notify_users(public.submission_reviewers(NEW.target_level, NEW.region),
            label || ' baru: ' || NEW.title,
            'Dari ' || CASE WHEN NEW.submitter_role = 'klub' THEN 'klub' ELSE 'cabang' END || ' ' || NEW.region || '. Perlu ditinjau.',
            href, 'info');
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        IF NEW.status = 'pending' THEN  -- diajukan ulang setelah revisi
            PERFORM public.notify_users(public.submission_reviewers(NEW.target_level, NEW.region),
                label || ' diajukan ulang: ' || NEW.title, 'Pengaju sudah memperbaiki. Perlu ditinjau kembali.', href, 'info');
        ELSE
            PERFORM public.notify_users(ARRAY[NEW.submitted_by],
                CASE NEW.status WHEN 'approved' THEN 'Disetujui: ' WHEN 'rejected' THEN 'Ditolak: ' ELSE 'Perlu perbaikan: ' END || NEW.title,
                COALESCE(NEW.review_note, ''), href,
                CASE NEW.status WHEN 'approved' THEN 'success' WHEN 'rejected' THEN 'warning' ELSE 'warning' END);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_submission_notify ON public.submissions;
CREATE TRIGGER trg_submission_notify AFTER INSERT OR UPDATE OF status ON public.submissions
    FOR EACH ROW EXECUTE FUNCTION public.trg_submission_notify();

-- Notifikasi juga untuk pengajuan perubahan atlet (change_requests) yang sudah ada
CREATE OR REPLACE FUNCTION public.trg_change_request_notify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    r TEXT; kname TEXT;
BEGIN
    SELECT k.region, k.name INTO r, kname FROM public.klub k WHERE k.id = NEW.klub_id;
    IF TG_OP = 'INSERT' THEN
        PERFORM public.notify_users(public.submission_reviewers('cabang', r),
            'Pengajuan data atlet: ' || kname, 'Perlu persetujuan di menu Persetujuan.', '/admin/persetujuan', 'info');
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'rejected') THEN
        PERFORM public.notify_users(ARRAY[NEW.requested_by],
            CASE NEW.status WHEN 'approved' THEN 'Perubahan atlet disetujui' ELSE 'Perubahan atlet ditolak' END,
            COALESCE(NEW.review_note, ''), '/admin/klub-saya', CASE NEW.status WHEN 'approved' THEN 'success' ELSE 'warning' END);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_change_request_notify ON public.change_requests;
CREATE TRIGGER trg_change_request_notify AFTER INSERT OR UPDATE OF status ON public.change_requests
    FOR EACH ROW EXECUTE FUNCTION public.trg_change_request_notify();

-- 6) Tinjau pengajuan ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.review_submission(p_id UUID, p_decision TEXT, p_note TEXT DEFAULT NULL)
RETURNS public.submissions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.submissions;
BEGIN
    IF p_decision NOT IN ('approved', 'rejected', 'revision') THEN RAISE EXCEPTION 'Keputusan tidak valid'; END IF;
    SELECT * INTO s FROM public.submissions WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pengajuan tidak ditemukan'; END IF;
    IF s.status <> 'pending' THEN RAISE EXCEPTION 'Pengajuan tidak sedang menunggu'; END IF;
    IF NOT public.can_review_submission(s.target_level, s.region) THEN RAISE EXCEPTION 'Tidak berwenang meninjau pengajuan ini'; END IF;
    IF (p_decision = 'rejected' OR p_decision = 'revision') AND COALESCE(trim(p_note), '') = '' THEN
        RAISE EXCEPTION 'Catatan wajib diisi untuk penolakan atau permintaan perbaikan';
    END IF;
    UPDATE public.submissions
    SET status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
    WHERE id = p_id RETURNING * INTO s;
    RETURN s;
END;
$$;
REVOKE ALL ON FUNCTION public.review_submission(uuid, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.review_submission(uuid, text, text) TO authenticated;

-- 7) Profil sesi: tambah jumlah notifikasi belum dibaca & pengajuan menunggu untuk ditinjau --------
CREATE OR REPLACE FUNCTION public.my_admin_profile()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE WHEN a.user_id IS NULL THEN NULL ELSE jsonb_build_object(
        'role', a.role, 'region', a.region, 'klub_id', a.klub_id, 'klub_name', k.name,
        'pending_count', (
            SELECT count(*) FROM public.change_requests cr LEFT JOIN public.klub kk ON kk.id = cr.klub_id
            WHERE cr.status = 'pending' AND (a.role IN ('superadmin','admin') OR (a.role = 'cabang' AND kk.region = a.region))
        ),
        'submission_count', (
            SELECT count(*) FROM public.submissions s
            WHERE s.status = 'pending' AND (
                (a.role IN ('superadmin','admin')) OR (a.role = 'cabang' AND s.target_level = 'cabang' AND s.region = a.region)
            )
        ),
        'unread_count', (SELECT count(*) FROM public.notifications n WHERE n.user_id = a.user_id AND n.read_at IS NULL)
    ) END
    FROM (SELECT auth.uid() AS uid) u
    LEFT JOIN public.admin_users a ON a.user_id = u.uid
    LEFT JOIN public.klub k ON k.id = a.klub_id;
$$;
