-- =============================================================
-- 6000: Hasil lomba per peserta, poin, dan sertifikat (Fase 4b) — semuanya OPSIONAL per event
--  - events: certificate_mode (none | attendees | winners; bawaan none), certificate_top (juara 1..N),
--            cert_signers (maks 2 penanda tangan {name,title,signature}), point_system_ids (sistem poin yang dihitung;
--            kosong = tanpa poin; hanya Pengurus Provinsi yang boleh memilih), results_published_at.
--  - event_participants: rank, result_time, result_status (ok|dnf|dsq|mp|dns), points {system_id: n},
--            points_applied (poin yang sudah ditambahkan ke athlete_points), cert_code (kode verifikasi sertifikat).
--  - Kolom hasil hanya bisa diubah lewat RPC save_event_results / publish / unpublish.
--  - Terbitkan hasil: poin ditambahkan ke total atlet sebagai SELISIH (aman diterbitkan ulang / dikoreksi),
--    kode sertifikat dibuat untuk peserta yang berhak, klub menerima notifikasi.
--  - Publik: event_results_public (hasil per kelas tanpa data pribadi), certificate_public (verifikasi sertifikat).
-- Butuh migrasi 5800 & 5900. Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Kolom
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS certificate_mode TEXT NOT NULL DEFAULT 'none';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS certificate_top INTEGER NOT NULL DEFAULT 3;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cert_signers JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS point_system_ids UUID[] NOT NULL DEFAULT '{}';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS results_published_at TIMESTAMPTZ;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_certificate_mode_check;
ALTER TABLE public.events ADD CONSTRAINT events_certificate_mode_check CHECK (certificate_mode IN ('none', 'attendees', 'winners'));
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_certificate_top_check;
ALTER TABLE public.events ADD CONSTRAINT events_certificate_top_check CHECK (certificate_top BETWEEN 1 AND 10);
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_cert_signers_check;
ALTER TABLE public.events ADD CONSTRAINT events_cert_signers_check CHECK (jsonb_typeof(cert_signers) = 'array' AND jsonb_array_length(cert_signers) <= 2);

ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS rank INTEGER;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS result_time TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS result_status TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS points JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS points_applied JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS cert_code TEXT;
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_result_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_result_check CHECK (
    (rank IS NULL OR rank BETWEEN 1 AND 100000)
    AND (result_time IS NULL OR result_time ~ '^\d{1,2}(:\d{2}){1,2}$')
    AND (result_status IS NULL OR result_status IN ('ok', 'dnf', 'dsq', 'mp', 'dns')));
CREATE UNIQUE INDEX IF NOT EXISTS event_participants_cert_key ON public.event_participants (cert_code) WHERE cert_code IS NOT NULL;

-- 2) Penjaga: sistem poin hanya dipilih Pengprov; kolom hasil hanya lewat RPC.
CREATE OR REPLACE FUNCTION public.events_points_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NOT NULL AND COALESCE(public.current_admin_role(), '') IN ('cabang', 'klub') THEN
        NEW.point_system_ids := CASE WHEN TG_OP = 'UPDATE' THEN OLD.point_system_ids ELSE '{}'::uuid[] END;
    END IF;
    IF current_setting('app.results', true) IS DISTINCT FROM '1' THEN
        NEW.results_published_at := CASE WHEN TG_OP = 'UPDATE' THEN OLD.results_published_at ELSE NULL END;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_events_points_guard ON public.events;
CREATE TRIGGER trg_events_points_guard BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.events_points_guard();

CREATE OR REPLACE FUNCTION public.participants_results_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF current_setting('app.results', true) = '1' THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.rank := NULL; NEW.result_time := NULL; NEW.result_status := NULL;
        NEW.points := '{}'::jsonb; NEW.points_applied := '{}'::jsonb; NEW.cert_code := NULL;
    ELSE
        NEW.rank := OLD.rank; NEW.result_time := OLD.result_time; NEW.result_status := OLD.result_status;
        NEW.points := OLD.points; NEW.points_applied := OLD.points_applied; NEW.cert_code := OLD.cert_code;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_participants_results_guard ON public.event_participants;
CREATE TRIGGER trg_participants_results_guard BEFORE INSERT OR UPDATE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.participants_results_guard();

-- Poin yang sudah ditambahkan tidak boleh hilang diam-diam saat peserta dihapus: kurangi dulu dari total atlet.
CREATE OR REPLACE FUNCTION public.participants_points_revert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k TEXT;
BEGIN
    IF OLD.athlete_id IS NOT NULL THEN
        FOR k IN SELECT jsonb_object_keys(OLD.points_applied) LOOP
            UPDATE public.athlete_points SET points = GREATEST(0, points - COALESCE((OLD.points_applied->>k)::int, 0))
             WHERE athlete_id = OLD.athlete_id AND system_id = k::uuid;
        END LOOP;
    END IF;
    RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS trg_participants_points_revert ON public.event_participants;
CREATE TRIGGER trg_participants_points_revert BEFORE DELETE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.participants_points_revert();

-- 3) Siapa yang mengelola hasil: Pengprov (superadmin/admin dengan peserta.manage atau events.manage) atau penyelenggara.
CREATE OR REPLACE FUNCTION public.can_manage_results(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (COALESCE(public.current_admin_role(), '') IN ('superadmin', 'admin')
            AND (public.has_permission('peserta.manage') OR public.has_permission('events.manage')))
        OR public.owns_event(p_event_id);
$$;

-- Terapkan selisih poin satu event ke athlete_points (p_unapply = tarik semua).
CREATE OR REPLACE FUNCTION public._apply_event_points(p_event_id UUID, p_unapply BOOLEAN DEFAULT false)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r RECORD; k TEXT; v_systems UUID[]; v_target INT; v_done INT; v_new JSONB;
BEGIN
    SELECT point_system_ids INTO v_systems FROM public.events WHERE id = p_event_id;
    PERFORM set_config('app.results', '1', true);
    FOR r IN SELECT ep.id, ep.athlete_id, ep.points, ep.points_applied, ep.status FROM public.event_participants ep WHERE ep.event_id = p_event_id LOOP
        v_new := '{}'::jsonb;
        FOR k IN SELECT DISTINCT x FROM (SELECT jsonb_object_keys(r.points_applied) AS x
                                          UNION SELECT unnest(v_systems)::text) s LOOP
            v_target := CASE WHEN p_unapply OR r.athlete_id IS NULL OR r.status IN ('pending', 'rejected', 'cancelled')
                                  OR NOT (k::uuid = ANY (v_systems)) THEN 0
                             ELSE GREATEST(0, COALESCE((r.points->>k)::int, 0)) END;
            v_done := COALESCE((r.points_applied->>k)::int, 0);
            IF r.athlete_id IS NOT NULL AND v_target <> v_done
               AND EXISTS (SELECT 1 FROM public.point_systems ps WHERE ps.id = k::uuid) THEN
                INSERT INTO public.athlete_points (athlete_id, system_id, points) VALUES (r.athlete_id, k::uuid, GREATEST(0, v_target - v_done))
                ON CONFLICT (athlete_id, system_id) DO UPDATE SET points = GREATEST(0, public.athlete_points.points + (v_target - v_done));
            END IF;
            IF v_target > 0 THEN v_new := v_new || jsonb_build_object(k, v_target); END IF;
        END LOOP;
        IF v_new IS DISTINCT FROM r.points_applied THEN
            UPDATE public.event_participants SET points_applied = v_new WHERE id = r.id;
        END IF;
    END LOOP;
END;
$$;

-- 4) Simpan hasil. p_rows: [{"id": "...", "rank": 1, "time": "45:12", "status": "ok", "points": {"<system_id>": 100}}]
CREATE OR REPLACE FUNCTION public.save_event_results(p_event_id UUID, p_rows JSONB)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it JSONB; v_n INTEGER := 0; v_rows INTEGER; v_systems UUID[]; v_published TIMESTAMPTZ; v_pts JSONB; k TEXT; v_time TEXT; v_status TEXT; v_rank INT;
BEGIN
    IF NOT public.can_manage_results(p_event_id) THEN RAISE EXCEPTION 'Anda tidak berwenang mengelola hasil event ini'; END IF;
    IF jsonb_typeof(p_rows) <> 'array' THEN RAISE EXCEPTION 'Data hasil tidak valid'; END IF;
    SELECT point_system_ids, results_published_at INTO v_systems, v_published FROM public.events WHERE id = p_event_id;
    PERFORM set_config('app.results', '1', true);
    FOR it IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
        v_rank := NULLIF(it->>'rank', '')::int;
        v_time := NULLIF(btrim(COALESCE(it->>'time', '')), '');
        v_status := NULLIF(lower(btrim(COALESCE(it->>'status', ''))), '');
        IF v_time IS NOT NULL AND v_time !~ '^\d{1,2}(:\d{2}){1,2}$' THEN RAISE EXCEPTION 'Format waktu "%" tidak valid (mm:ss atau j:mm:ss)', v_time; END IF;
        IF v_status IS NOT NULL AND v_status NOT IN ('ok', 'dnf', 'dsq', 'mp', 'dns') THEN RAISE EXCEPTION 'Status hasil "%" tidak valid', v_status; END IF;
        IF v_rank IS NOT NULL AND (v_rank < 1 OR v_rank > 100000) THEN RAISE EXCEPTION 'Peringkat tidak valid'; END IF;
        v_pts := '{}'::jsonb;
        IF jsonb_typeof(it->'points') = 'object' THEN
            FOR k IN SELECT jsonb_object_keys(it->'points') LOOP
                IF k::uuid = ANY (v_systems) AND NULLIF(it->'points'->>k, '') IS NOT NULL THEN
                    IF (it->'points'->>k)::int NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Nilai poin tidak valid'; END IF;
                    v_pts := v_pts || jsonb_build_object(k, (it->'points'->>k)::int);
                END IF;
            END LOOP;
        END IF;
        UPDATE public.event_participants ep SET rank = v_rank, result_time = v_time, result_status = v_status, points = v_pts
         WHERE ep.id = (it->>'id')::uuid AND ep.event_id = p_event_id AND ep.status NOT IN ('pending', 'rejected');
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        v_n := v_n + v_rows;
    END LOOP;
    -- Hasil sudah terbit: koreksi langsung diterapkan ke poin atlet.
    IF v_published IS NOT NULL THEN PERFORM public._apply_event_points(p_event_id); END IF;
    RETURN v_n;
END;
$$;

-- 5) Terbitkan / tarik hasil
CREATE OR REPLACE FUNCTION public.publish_event_results(p_event_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_certs INTEGER;
BEGIN
    IF NOT public.can_manage_results(p_event_id) THEN RAISE EXCEPTION 'Anda tidak berwenang menerbitkan hasil event ini'; END IF;
    SELECT ev.title, ev.certificate_mode, ev.certificate_top, ev.approval_status, ev.results_published_at INTO e FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF e.approval_status <> 'approved' THEN RAISE EXCEPTION 'Event belum disetujui'; END IF;
    PERFORM set_config('app.results', '1', true);
    -- Sertifikat: semua peserta hadir (attendees) atau juara 1..N dengan hasil sah (winners).
    UPDATE public.event_participants ep SET cert_code = CASE
        WHEN e.certificate_mode = 'attendees' AND ep.status = 'checked_in'
          OR e.certificate_mode = 'winners' AND ep.status = 'checked_in' AND ep.rank <= e.certificate_top AND COALESCE(ep.result_status, 'ok') = 'ok'
        THEN COALESCE(ep.cert_code, 'S' || upper(substr(md5(gen_random_uuid()::text), 1, 9)))
        ELSE NULL END
    WHERE ep.event_id = p_event_id;
    SELECT count(*) INTO v_certs FROM public.event_participants WHERE event_id = p_event_id AND cert_code IS NOT NULL;
    UPDATE public.events SET results_published_at = now() WHERE id = p_event_id;
    PERFORM public._apply_event_points(p_event_id);
    IF e.results_published_at IS NOT NULL THEN RETURN v_certs; END IF; -- terbit ulang: tanpa notifikasi lagi
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT DISTINCT a.user_id, 'Hasil event diterbitkan', e.title, '/admin/daftar-event/' || p_event_id, 'success'
    FROM public.event_participants ep JOIN public.admin_users a ON a.role = 'klub' AND a.klub_id = ep.klub_id
    WHERE ep.event_id = p_event_id AND ep.status NOT IN ('pending', 'rejected', 'cancelled') AND a.user_id IS DISTINCT FROM auth.uid();
    RETURN v_certs;
END;
$$;

CREATE OR REPLACE FUNCTION public.unpublish_event_results(p_event_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.can_manage_results(p_event_id) THEN RAISE EXCEPTION 'Anda tidak berwenang'; END IF;
    PERFORM public._apply_event_points(p_event_id, true);
    PERFORM set_config('app.results', '1', true);
    UPDATE public.events SET results_published_at = NULL WHERE id = p_event_id;
END;
$$;

-- 6) Publik: hasil per kelas (tanpa data pribadi) & verifikasi sertifikat
CREATE OR REPLACE FUNCTION public.event_results_public(p_event_id UUID)
RETURNS TABLE (class TEXT, rank INTEGER, name TEXT, origin TEXT, result_time TEXT, result_status TEXT, bib TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT ep.class, ep.rank, ep.name,
           COALESCE(k.name, ep.origin_name, CASE ep.origin_type WHEN 'perorangan' THEN 'Perorangan' ELSE NULL END),
           ep.result_time, ep.result_status, ep.bib
    FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    LEFT JOIN public.klub k ON k.id = ep.klub_id
    WHERE ep.event_id = p_event_id AND e.results_published_at IS NOT NULL AND e.approval_status = 'approved'
      AND ep.status NOT IN ('pending', 'rejected', 'cancelled')
      AND (ep.rank IS NOT NULL OR ep.result_status IS NOT NULL)
    ORDER BY ep.class NULLS LAST, ep.rank NULLS LAST, ep.name;
$$;

CREATE OR REPLACE FUNCTION public.certificate_public(p_code TEXT)
RETURNS TABLE (code TEXT, name TEXT, origin TEXT, class TEXT, rank INTEGER, result_time TEXT, certificate_mode TEXT, certificate_top INTEGER,
               event_id UUID, event_title TEXT, event_date TEXT, event_location TEXT, published_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT ep.cert_code, ep.name, COALESCE(k.name, ep.origin_name), ep.class,
           CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.rank END, ep.result_time, e.certificate_mode, e.certificate_top,
           e.id, e.title, e.date, e.location, e.results_published_at
    FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    LEFT JOIN public.klub k ON k.id = ep.klub_id
    WHERE ep.cert_code = upper(btrim(p_code)) AND e.results_published_at IS NOT NULL AND e.approval_status = 'approved';
$$;

-- 7) Pendaftaran klub: tambah hasil & kode sertifikat (tipe kembalian berubah → DROP dulu).
DROP FUNCTION IF EXISTS public.klub_registrations(uuid);
CREATE FUNCTION public.klub_registrations(p_event_id UUID DEFAULT NULL)
RETURNS TABLE (id UUID, event_id UUID, athlete_id UUID, name TEXT, gender TEXT, class TEXT, bib TEXT, status TEXT,
               payment_status TEXT, amount_due INTEGER, review_note TEXT, has_proof BOOLEAN, created_at TIMESTAMPTZ,
               rank INTEGER, result_time TEXT, result_status TEXT, cert_code TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.id, p.event_id, p.athlete_id, p.name, p.gender, p.class, p.bib, p.status,
           CASE WHEN e.is_paid THEN p.payment_status END, CASE WHEN e.is_paid THEN COALESCE(p.fee_amount, e.fee_amount) END,
           p.review_note, p.payment_proof IS NOT NULL, p.created_at,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.rank END,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.result_time END,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.result_status END,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.cert_code END
    FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
    WHERE COALESCE(public.current_admin_role(), '') = 'klub' AND p.klub_id = public.my_klub_id()
      AND (p_event_id IS NULL OR p.event_id = p_event_id)
    ORDER BY p.created_at DESC, p.name;
$$;

-- 8) Hak eksekusi
DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['can_manage_results(uuid)', 'save_event_results(uuid,jsonb)', 'publish_event_results(uuid)',
                             'unpublish_event_results(uuid)', 'klub_registrations(uuid)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
    FOREACH f IN ARRAY ARRAY['event_results_public(uuid)', 'certificate_public(text)'] LOOP
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
    END LOOP;
    REVOKE ALL ON FUNCTION public._apply_event_points(uuid,boolean) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.events_points_guard() FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.participants_results_guard() FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.participants_points_revert() FROM public, anon, authenticated;
END $$;
