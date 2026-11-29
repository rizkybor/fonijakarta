-- =============================================================
-- 1500: Dokumen event + Delegasi (kontingen FONI DKI Jakarta)
--  Khusus Pengurus Provinsi (superadmin/admin).
--  - event_documents : lampiran per event di bucket privat dokumen, folder events/<event_id>/
--  - delegations     : kontingen untuk sebuah agenda (mis. FORNAS), bisa terkait events
--  - delegation_categories : kelas/kategori lomba yang dibuka di agenda tsb
--  - delegation_athletes   : atlet yang diberangkatkan per kategori + hasil (waktu, urutan, status)
-- =============================================================

-- 1) Dokumen event ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_documents (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id   UUID NOT NULL REFERENCES public.events (id) ON DELETE CASCADE,
    path       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    size       INTEGER NOT NULL CHECK (size > 0 AND size <= 1572864),
    mime       TEXT NOT NULL,
    label      TEXT,                    -- mis. "Proposal", "Surat tugas", "Hasil lomba"
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS event_documents_event_idx ON public.event_documents (event_id);
ALTER TABLE public.event_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin kelola event_documents" ON public.event_documents;
CREATE POLICY "admin kelola event_documents" ON public.event_documents
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage: Pengurus Provinsi unggah/baca/hapus dokumen/events/<uuid>/<uuid>.<ext>
DROP POLICY IF EXISTS "dokumen: admin unggah event" ON storage.objects;
CREATE POLICY "dokumen: admin unggah event" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'dokumen' AND public.is_admin()
        AND name ~* '^events/[a-f0-9-]{36}/[a-z0-9_-]+\.(pdf|jpe?g|png|webp|docx?|xlsx?)$');
DROP POLICY IF EXISTS "dokumen: admin baca event" ON storage.objects;
CREATE POLICY "dokumen: admin baca event" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'dokumen' AND public.is_admin() AND name LIKE 'events/%');
DROP POLICY IF EXISTS "dokumen: admin hapus event" ON storage.objects;
CREATE POLICY "dokumen: admin hapus event" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'dokumen' AND public.is_admin() AND name LIKE 'events/%');

-- 2) Delegasi ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delegations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id    UUID REFERENCES public.events (id) ON DELETE SET NULL,  -- opsional: tautan ke agenda di menu Events
    name        TEXT NOT NULL,                                          -- mis. "FORNAS IX Sulawesi Tengah 2027"
    organizer   TEXT,                                                   -- penyelenggara (KORMI, IOF, dll)
    location    TEXT,
    starts_at   DATE,
    ends_at     DATE,
    status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final', 'completed')),
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT delegations_dates_check CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE IF NOT EXISTS public.delegation_categories (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    delegation_id UUID NOT NULL REFERENCES public.delegations (id) ON DELETE CASCADE,
    name          TEXT NOT NULL,          -- mis. "Sprint", "Middle", "Relay"
    class         TEXT NOT NULL,          -- mis. "M21", "W18", "Mixed"
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (delegation_id, name, class)
);

CREATE TABLE IF NOT EXISTS public.delegation_athletes (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    delegation_id  UUID NOT NULL REFERENCES public.delegations (id) ON DELETE CASCADE,
    category_id    UUID NOT NULL REFERENCES public.delegation_categories (id) ON DELETE CASCADE,
    athlete_id     UUID NOT NULL REFERENCES public.athletes (id) ON DELETE CASCADE,
    bib            TEXT,
    result_status  TEXT NOT NULL DEFAULT 'pending' CHECK (result_status IN ('pending', 'finish', 'dnf', 'dsq', 'dns')),
    result_time    INTERVAL,              -- waktu tempuh, mis. 00:34:12
    result_rank    INTEGER CHECK (result_rank IS NULL OR result_rank > 0),
    notes          TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (category_id, athlete_id)
);
CREATE INDEX IF NOT EXISTS delegation_athletes_del_idx ON public.delegation_athletes (delegation_id, category_id);

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['delegations', 'delegation_athletes'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['delegations', 'delegation_categories', 'delegation_athletes'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "admin kelola %s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "admin kelola %s" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t, t);
  END LOOP;
END $$;

-- Pastikan kategori & atlet pada baris delegation_athletes berasal dari delegasi yang sama
CREATE OR REPLACE FUNCTION public.trg_delegation_athlete_check()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.delegation_categories c WHERE c.id = NEW.category_id AND c.delegation_id = NEW.delegation_id) THEN
        RAISE EXCEPTION 'Kategori tidak termasuk delegasi ini';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_delegation_athlete_check ON public.delegation_athletes;
CREATE TRIGGER trg_delegation_athlete_check BEFORE INSERT OR UPDATE ON public.delegation_athletes
    FOR EACH ROW EXECUTE FUNCTION public.trg_delegation_athlete_check();

-- 3) Pengurus Cabang mengetahui atlet wilayahnya yang diberangkatkan ------------
-- Baca: delegasi & kategori (semua, hanya baca); baris atlet hanya untuk atlet klub di wilayahnya.
DROP POLICY IF EXISTS "cabang baca delegations" ON public.delegations;
CREATE POLICY "cabang baca delegations" ON public.delegations FOR SELECT TO authenticated
    USING (public.my_region() IS NOT NULL);
DROP POLICY IF EXISTS "cabang baca delegation_categories" ON public.delegation_categories;
CREATE POLICY "cabang baca delegation_categories" ON public.delegation_categories FOR SELECT TO authenticated
    USING (public.my_region() IS NOT NULL);
DROP POLICY IF EXISTS "cabang baca delegation_athletes" ON public.delegation_athletes;
CREATE POLICY "cabang baca delegation_athletes" ON public.delegation_athletes FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = athlete_id AND public.cabang_manages_klub(a.klub_id)));
-- Akun klub melihat atletnya sendiri yang diberangkatkan
DROP POLICY IF EXISTS "klub baca delegation_athletes" ON public.delegation_athletes;
CREATE POLICY "klub baca delegation_athletes" ON public.delegation_athletes FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.athletes a WHERE a.id = athlete_id AND a.klub_id = public.my_klub_id()));
DROP POLICY IF EXISTS "klub baca delegations" ON public.delegations;
CREATE POLICY "klub baca delegations" ON public.delegations FOR SELECT TO authenticated
    USING (public.my_klub_id() IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.delegation_athletes da JOIN public.athletes a ON a.id = da.athlete_id
        WHERE da.delegation_id = delegations.id AND a.klub_id = public.my_klub_id()));
DROP POLICY IF EXISTS "klub baca delegation_categories" ON public.delegation_categories;
CREATE POLICY "klub baca delegation_categories" ON public.delegation_categories FOR SELECT TO authenticated
    USING (public.my_klub_id() IS NOT NULL);

-- Notifikasi ke cabang (wilayah klub atlet) dan akun klub saat atlet didaftarkan / hasil dicatat
CREATE OR REPLACE FUNCTION public.trg_delegation_athlete_notify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    a_name TEXT; k_id UUID; k_name TEXT; k_region TEXT; d_name TEXT; c_label TEXT; targets UUID[];
BEGIN
    SELECT a.name, a.klub_id, k.name, k.region INTO a_name, k_id, k_name, k_region
    FROM public.athletes a JOIN public.klub k ON k.id = a.klub_id WHERE a.id = NEW.athlete_id;
    SELECT d.name INTO d_name FROM public.delegations d WHERE d.id = NEW.delegation_id;
    SELECT c.name || ' ' || c.class INTO c_label FROM public.delegation_categories c WHERE c.id = NEW.category_id;
    SELECT COALESCE(array_agg(user_id), '{}') INTO targets FROM public.admin_users
    WHERE (role = 'cabang' AND region = k_region) OR (role = 'klub' AND klub_id = k_id);

    IF TG_OP = 'INSERT' THEN
        PERFORM public.notify_users(targets,
            'Atlet diberangkatkan: ' || a_name,
            k_name || ' · ' || d_name || ' · kategori ' || c_label || '. Berlomba atas nama FONI DKI Jakarta.',
            '/admin/delegasi/' || NEW.delegation_id, 'info');
    ELSIF TG_OP = 'UPDATE' AND NEW.result_status <> 'pending' AND (OLD.result_status IS DISTINCT FROM NEW.result_status OR OLD.result_time IS DISTINCT FROM NEW.result_time OR OLD.result_rank IS DISTINCT FROM NEW.result_rank) THEN
        PERFORM public.notify_users(targets,
            'Hasil ' || a_name || ' · ' || c_label,
            CASE NEW.result_status WHEN 'finish' THEN 'Peringkat ' || COALESCE(NEW.result_rank::text, '-') || ', waktu ' || COALESCE(to_char(NEW.result_time, 'HH24:MI:SS'), '-')
                 WHEN 'dnf' THEN 'Tidak menyelesaikan lomba (DNF)' WHEN 'dsq' THEN 'Didiskualifikasi (DSQ)' ELSE 'Tidak start (DNS)' END || ' · ' || d_name,
            '/admin/delegasi/' || NEW.delegation_id, CASE WHEN NEW.result_status = 'finish' THEN 'success' ELSE 'warning' END);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_delegation_athlete_notify ON public.delegation_athletes;
CREATE TRIGGER trg_delegation_athlete_notify AFTER INSERT OR UPDATE ON public.delegation_athletes
    FOR EACH ROW EXECUTE FUNCTION public.trg_delegation_athlete_notify();
