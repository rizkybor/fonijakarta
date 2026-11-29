-- =============================================================
-- 2000: Jejak audit, pelacakan status, nomor anggota (ID Card)
--  - created_by/updated_by di semua tabel inti + trigger set_audit() (auth.uid())
--  - account_labels: view email/peran per user_id untuk menampilkan "oleh siapa"
--  - status_history: riwayat status change_requests / submissions / reports (trigger otomatis)
--  - member_no untuk athletes (FDKI-A-00001) & sdm_tersertifikasi (FDKI-S-00001), sdm.photo
--  - athlete_recap dibuat ulang dengan member_no & audit
-- Semua perintah aman dijalankan berulang.
-- =============================================================

-- 1) Audit: created_by / updated_by -----------------------------------------
CREATE OR REPLACE FUNCTION public.set_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.created_by := COALESCE(NEW.created_by, auth.uid());
        NEW.updated_by := COALESCE(NEW.updated_by, auth.uid());
    ELSE
        NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
    END IF;
    RETURN NEW;
END;
$$;

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['berita', 'events', 'galeripeta', 'klub', 'athletes', 'athlete_profiles', 'sdm_tersertifikasi', 'pengurus', 'partners', 'point_systems',
                           'change_requests', 'submissions', 'reports', 'archives', 'archive_files', 'delegations', 'delegation_categories', 'delegation_athletes',
                           'event_documents', 'announcements', 'submission_files', 'report_files'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_audit ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_audit()', t);
  END LOOP;
END $$;
-- Isi created_by dari kolom pengaju yang sudah ada
UPDATE public.change_requests SET created_by = requested_by WHERE created_by IS NULL;
UPDATE public.submissions SET created_by = submitted_by WHERE created_by IS NULL;
UPDATE public.reports SET created_by = submitted_by WHERE created_by IS NULL;

-- Label akun (email/peran) untuk menampilkan "oleh siapa"; hanya akun admin
DROP VIEW IF EXISTS public.account_labels;
CREATE VIEW public.account_labels AS
SELECT a.user_id, u.email::TEXT AS email, a.role, a.region, k.name AS klub_name
FROM public.admin_users a JOIN auth.users u ON u.id = a.user_id LEFT JOIN public.klub k ON k.id = a.klub_id;
REVOKE ALL ON public.account_labels FROM public, anon;
GRANT SELECT ON public.account_labels TO authenticated;

-- 2) Riwayat status (tracking) ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.status_history (
    id         BIGSERIAL PRIMARY KEY,
    entity     TEXT NOT NULL CHECK (entity IN ('change_requests', 'submissions', 'reports')),
    entity_id  UUID NOT NULL,
    status     TEXT NOT NULL,
    actor      UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    note       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS status_history_entity_idx ON public.status_history (entity, entity_id, id);
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "baca riwayat status sesuai akses" ON public.status_history;
CREATE POLICY "baca riwayat status sesuai akses" ON public.status_history FOR SELECT TO authenticated USING (
    (entity = 'change_requests' AND EXISTS (SELECT 1 FROM public.change_requests c WHERE c.id = entity_id))
 OR (entity = 'submissions'     AND EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = entity_id))
 OR (entity = 'reports'         AND EXISTS (SELECT 1 FROM public.reports r WHERE r.id = entity_id))
);

CREATE OR REPLACE FUNCTION public.trg_status_history()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_note TEXT; n JSONB := to_jsonb(NEW); o JSONB;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        o := to_jsonb(OLD);
        -- Hanya catat bila status berubah, atau diajukan ulang (submitted_at berubah pada status yang sama)
        IF n->>'status' = o->>'status' AND (n->>'submitted_at') IS NOT DISTINCT FROM (o->>'submitted_at') THEN RETURN NEW; END IF;
        IF n->>'review_note' IS DISTINCT FROM o->>'review_note' THEN v_note := n->>'review_note'; END IF;
        IF n->>'status' = o->>'status' THEN v_note := COALESCE(v_note, 'Diajukan ulang'); END IF;
    END IF;
    INSERT INTO public.status_history (entity, entity_id, status, actor, note)
    VALUES (TG_TABLE_NAME, (n->>'id')::UUID, n->>'status', auth.uid(), v_note);
    RETURN NEW;
END;
$$;
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['change_requests', 'submissions', 'reports'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_status_history ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_status_history AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_status_history()', t);
  END LOOP;
END $$;
-- Isi awal riwayat untuk data lama (sekali)
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'change_requests', c.id, 'pending', c.requested_by, NULL, c.created_at FROM public.change_requests c
WHERE NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'change_requests' AND h.entity_id = c.id);
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'change_requests', c.id, c.status, c.reviewed_by, c.review_note, c.reviewed_at FROM public.change_requests c
WHERE c.status <> 'pending' AND c.reviewed_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'change_requests' AND h.entity_id = c.id AND h.status = c.status);
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'submissions', s.id, 'pending', s.submitted_by, NULL, s.created_at FROM public.submissions s
WHERE NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'submissions' AND h.entity_id = s.id);
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'submissions', s.id, s.status, s.reviewed_by, s.review_note, s.reviewed_at FROM public.submissions s
WHERE s.status <> 'pending' AND s.reviewed_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'submissions' AND h.entity_id = s.id AND h.status = s.status);
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'reports', r.id, 'draft', r.submitted_by, NULL, r.created_at FROM public.reports r
WHERE NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'reports' AND h.entity_id = r.id);
INSERT INTO public.status_history (entity, entity_id, status, actor, note, created_at)
SELECT 'reports', r.id, r.status, COALESCE(r.reviewed_by, r.submitted_by), r.review_note, COALESCE(r.reviewed_at, r.submitted_at) FROM public.reports r
WHERE r.status <> 'draft' AND NOT EXISTS (SELECT 1 FROM public.status_history h WHERE h.entity = 'reports' AND h.entity_id = r.id AND h.status = r.status);

-- 3) Nomor anggota (ID Card) ------------------------------------------------
ALTER TABLE public.athletes ADD COLUMN IF NOT EXISTS member_no TEXT UNIQUE;
ALTER TABLE public.sdm_tersertifikasi ADD COLUMN IF NOT EXISTS member_no TEXT UNIQUE;
ALTER TABLE public.sdm_tersertifikasi ADD COLUMN IF NOT EXISTS photo TEXT;
CREATE SEQUENCE IF NOT EXISTS public.athlete_member_seq;
CREATE SEQUENCE IF NOT EXISTS public.sdm_member_seq;

CREATE OR REPLACE FUNCTION public.set_member_no()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.member_no IS NULL THEN
        NEW.member_no := CASE TG_TABLE_NAME
            WHEN 'athletes' THEN 'FDKI-A-' || lpad(nextval('public.athlete_member_seq')::TEXT, 5, '0')
            ELSE 'FDKI-S-' || lpad(nextval('public.sdm_member_seq')::TEXT, 5, '0') END;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_set_member_no ON public.athletes;
CREATE TRIGGER trg_set_member_no BEFORE INSERT ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.set_member_no();
DROP TRIGGER IF EXISTS trg_set_member_no ON public.sdm_tersertifikasi;
CREATE TRIGGER trg_set_member_no BEFORE INSERT ON public.sdm_tersertifikasi FOR EACH ROW EXECUTE FUNCTION public.set_member_no();
-- Isi data lama berurutan tanggal dibuat
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT id FROM public.athletes WHERE member_no IS NULL ORDER BY created_at, id LOOP
    UPDATE public.athletes SET member_no = 'FDKI-A-' || lpad(nextval('public.athlete_member_seq')::TEXT, 5, '0') WHERE id = r.id;
  END LOOP;
  FOR r IN SELECT id FROM public.sdm_tersertifikasi WHERE member_no IS NULL ORDER BY created_at, id LOOP
    UPDATE public.sdm_tersertifikasi SET member_no = 'FDKI-S-' || lpad(nextval('public.sdm_member_seq')::TEXT, 5, '0') WHERE id = r.id;
  END LOOP;
END $$;

-- 4) athlete_recap dengan member_no & audit ---------------------------------
DROP VIEW IF EXISTS public.athlete_recap;
CREATE VIEW public.athlete_recap AS
SELECT
    a.id, a.member_no, a.name, a.gender, a.class, a.photo, a.status, a.klub_id, a.created_at, a.updated_at, a.created_by, a.updated_by,
    k.name AS klub_name, k.region, k.registered AS klub_registered,
    CASE WHEN v.ok THEN p.birth_date END AS birth_date, CASE WHEN v.ok THEN p.birth_place END AS birth_place,
    CASE WHEN v.ok THEN p.phone END AS phone, CASE WHEN v.ok THEN p.email END AS email, CASE WHEN v.ok THEN p.address END AS address,
    CASE WHEN v.ok THEN p.joined_at END AS joined_at, CASE WHEN v.ok THEN p.si_card END AS si_card, CASE WHEN v.ok THEN p.notes END AS notes,
    CASE WHEN v.ok AND p.birth_date IS NOT NULL THEN EXTRACT(YEAR FROM age(current_date, p.birth_date))::INT END AS age,
    COALESCE((SELECT jsonb_object_agg(ap.system_id, ap.points) FROM public.athlete_points ap WHERE ap.athlete_id = a.id), '{}'::jsonb) AS points,
    COALESCE((SELECT sum(ap.points) FROM public.athlete_points ap JOIN public.point_systems s ON s.id = ap.system_id WHERE ap.athlete_id = a.id AND s.is_active), 0)::INT AS points_total,
    (SELECT count(DISTINCT da.delegation_id) FROM public.delegation_athletes da WHERE da.athlete_id = a.id)::INT AS delegation_count,
    (SELECT min(da.result_rank) FROM public.delegation_athletes da WHERE da.athlete_id = a.id AND da.result_status = 'finish') AS best_rank,
    (SELECT max(d.starts_at) FROM public.delegation_athletes da JOIN public.delegations d ON d.id = da.delegation_id WHERE da.athlete_id = a.id) AS last_delegation_at
FROM public.athletes a
JOIN public.klub k ON k.id = a.klub_id
LEFT JOIN public.athlete_profiles p ON p.athlete_id = a.id
CROSS JOIN LATERAL (SELECT public.can_view_athlete(a.id) AS ok) v;
DO $$ BEGIN
  EXECUTE 'ALTER VIEW public.athlete_recap SET (security_invoker = true)';
EXCEPTION WHEN OTHERS THEN NULL; END $$;
REVOKE ALL ON public.athlete_recap FROM public, anon;
GRANT SELECT ON public.athlete_recap TO authenticated;
