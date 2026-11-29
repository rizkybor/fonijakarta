-- =============================================================
-- 1700: Riwayat aktivitas (audit log), Pengumuman dashboard, Pemakaian storage per akun
-- =============================================================

-- 1) Riwayat aktivitas -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_log (
    id         BIGSERIAL PRIMARY KEY,
    user_id    UUID,                        -- auth.uid() saat itu (NULL untuk sistem)
    email      TEXT,
    role       TEXT,
    action     TEXT NOT NULL,               -- insert | update | delete | login | logout | review | custom
    entity     TEXT NOT NULL,               -- nama tabel / modul
    entity_id  TEXT,
    summary    TEXT,                        -- ringkasan terbaca manusia
    changes    JSONB,                       -- kolom yang berubah (update) / data singkat
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_log_created_idx ON public.activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS activity_log_user_idx ON public.activity_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS activity_log_entity_idx ON public.activity_log (entity, created_at DESC);
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "superadmin baca activity_log" ON public.activity_log;
CREATE POLICY "superadmin baca activity_log" ON public.activity_log FOR SELECT TO authenticated USING (public.is_superadmin());
-- tidak ada policy INSERT/UPDATE/DELETE untuk klien: hanya trigger & fungsi SECURITY DEFINER

-- Catat aktivitas dari aplikasi (login, logout, tinjauan) — hanya untuk diri sendiri
CREATE OR REPLACE FUNCTION public.log_activity(p_action TEXT, p_entity TEXT, p_entity_id TEXT DEFAULT NULL, p_summary TEXT DEFAULT NULL, p_changes JSONB DEFAULT NULL)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.activity_log (user_id, email, role, action, entity, entity_id, summary, changes)
    SELECT auth.uid(), u.email, a.role, p_action, p_entity, p_entity_id, p_summary, p_changes
    FROM (SELECT 1) x LEFT JOIN auth.users u ON u.id = auth.uid() LEFT JOIN public.admin_users a ON a.user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.log_activity(text, text, text, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.log_activity(text, text, text, text, jsonb) TO authenticated;

-- Trigger generik: ringkasan diambil dari kolom title/name/email bila ada; perubahan = kolom yang berbeda
CREATE OR REPLACE FUNCTION public.trg_log_activity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    rec JSONB; old_rec JSONB; summary TEXT; rid TEXT; diff JSONB := '{}'::jsonb; k TEXT;
    skip TEXT[] := ARRAY['updated_at', 'created_at', 'read_at'];
BEGIN
    rec := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
    old_rec := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END;
    summary := COALESCE(rec->>'title', rec->>'name', rec->>'label', rec->>'code', rec->>'email', rec->>'type');
    rid := COALESCE(rec->>'id', rec->>'user_id', rec->>'athlete_id');
    IF TG_OP = 'UPDATE' THEN
        FOR k IN SELECT jsonb_object_keys(rec) LOOP
            IF NOT (k = ANY(skip)) AND (rec->k) IS DISTINCT FROM (old_rec->k) THEN
                diff := diff || jsonb_build_object(k, jsonb_build_object('dari', old_rec->k, 'ke', rec->k));
            END IF;
        END LOOP;
        IF diff = '{}'::jsonb THEN RETURN NEW; END IF;  -- tidak ada perubahan berarti
        -- jangan simpan nilai panjang (konten HTML dsb.)
        IF diff ? 'content' THEN diff := diff - 'content' || '{"content": "diubah"}'::jsonb; END IF;
        IF diff ? 'sections' THEN diff := diff - 'sections' || '{"sections": "diubah"}'::jsonb; END IF;
        IF diff ? 'payload' THEN diff := diff - 'payload' || '{"payload": "diubah"}'::jsonb; END IF;
    ELSIF TG_OP = 'INSERT' THEN
        diff := NULL;
    END IF;
    INSERT INTO public.activity_log (user_id, email, role, action, entity, entity_id, summary, changes)
    SELECT auth.uid(), u.email, a.role, lower(TG_OP), TG_TABLE_NAME, rid, summary, diff
    FROM (SELECT 1) x LEFT JOIN auth.users u ON u.id = auth.uid() LEFT JOIN public.admin_users a ON a.user_id = auth.uid();
    RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['berita', 'events', 'galeripeta', 'klub', 'athletes', 'athlete_points', 'sdm_tersertifikasi', 'pengurus', 'partners', 'point_systems',
                           'admin_users', 'change_requests', 'submissions', 'submission_files', 'reports', 'report_files', 'archives', 'archive_files',
                           'delegations', 'delegation_categories', 'delegation_athletes', 'event_documents', 'announcements'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_log_activity ON public.%I', t);
      EXECUTE format('CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity()', t);
    END IF;
  END LOOP;
END $$;

-- 2) Pengumuman dashboard ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcements (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT NOT NULL,
    body        TEXT,
    kind        TEXT NOT NULL DEFAULT 'info' CHECK (kind IN ('info', 'success', 'warning', 'danger')),
    link_href   TEXT,
    link_label  TEXT,
    image       TEXT,                                   -- banner gambar opsional (bucket media/logos atau klub)
    audience    TEXT[] NOT NULL DEFAULT ARRAY['superadmin','admin','cabang','klub'],
    is_active   BOOLEAN NOT NULL DEFAULT true,
    starts_at   TIMESTAMPTZ,
    ends_at     TIMESTAMPTZ,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.announcements;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_log_activity ON public.announcements;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin kelola announcements" ON public.announcements;
CREATE POLICY "admin kelola announcements" ON public.announcements FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "semua akun baca announcements aktif" ON public.announcements;
CREATE POLICY "semua akun baca announcements aktif" ON public.announcements FOR SELECT TO authenticated
    USING (is_active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now())
           AND public.current_admin_role() = ANY (audience));

-- 3) Pemakaian storage per akun (superadmin) ---------------------------------
CREATE OR REPLACE FUNCTION public.storage_usage()
RETURNS TABLE (user_id UUID, email TEXT, role TEXT, region TEXT, klub_name TEXT, bucket TEXT, files BIGINT, bytes BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT o.owner, u.email::TEXT, a.role, a.region, k.name, o.bucket_id, count(*)::BIGINT,
           COALESCE(sum((o.metadata->>'size')::BIGINT), 0)::BIGINT
    FROM storage.objects o
    LEFT JOIN auth.users u ON u.id = o.owner
    LEFT JOIN public.admin_users a ON a.user_id = o.owner
    LEFT JOIN public.klub k ON k.id = a.klub_id
    WHERE public.is_superadmin()
    GROUP BY o.owner, u.email, a.role, a.region, k.name, o.bucket_id
    ORDER BY 8 DESC;
$$;
REVOKE ALL ON FUNCTION public.storage_usage() FROM public;
GRANT EXECUTE ON FUNCTION public.storage_usage() TO authenticated;

-- Daftar objek terbesar (untuk pembersihan)
CREATE OR REPLACE FUNCTION public.storage_largest(p_limit INT DEFAULT 50)
RETURNS TABLE (bucket TEXT, name TEXT, owner_email TEXT, bytes BIGINT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT o.bucket_id, o.name, u.email::TEXT, COALESCE((o.metadata->>'size')::BIGINT, 0), o.created_at
    FROM storage.objects o LEFT JOIN auth.users u ON u.id = o.owner
    WHERE public.is_superadmin()
    ORDER BY 4 DESC LIMIT GREATEST(1, LEAST(p_limit, 200));
$$;
REVOKE ALL ON FUNCTION public.storage_largest(int) FROM public;
GRANT EXECUTE ON FUNCTION public.storage_largest(int) TO authenticated;
