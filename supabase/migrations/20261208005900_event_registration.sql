-- =============================================================
-- 5900: Pendaftaran event mandiri (Fase 4a)
--  - events: registration_deadline (batas akhir daftar, tanggal WIB), quota (maks peserta; NULL = tanpa batas).
--  - event_participants.status + 'pending' (menunggu konfirmasi panitia) & 'rejected' (ditolak);
--    kolom email (pendaftar publik), payment_proof (path bukti bayar di bucket dokumen), review_note, reviewed_at/by.
--  - Pengurus Klub mendaftarkan atlet klubnya: RPC klub_register (status pending), klub_registrations, klub_cancel_registration.
--  - Formulir publik event "Terbuka untuk umum": RPC public_register (hanya service role; dipanggil server dengan anti-spam & batas per IP).
--  - Panitia (peserta.manage sesuai cakupan / penyelenggara) menerima/menolak: RPC review_participants + notifikasi ke klub.
--  - Peserta pending/ditolak tidak muncul di registrasi ulang.
-- Butuh migrasi 5500, 5700 & 5800. Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Kolom
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_deadline DATE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS quota INTEGER;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_quota_check;
ALTER TABLE public.events ADD CONSTRAINT events_quota_check CHECK (quota IS NULL OR quota BETWEEN 1 AND 100000);

ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS payment_proof TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_status_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_status_check
    CHECK (status IN ('pending', 'registered', 'checked_in', 'no_show', 'cancelled', 'rejected'));
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_email_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_email_check CHECK (email IS NULL OR char_length(email) <= 160);
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_payment_proof_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_payment_proof_check
    CHECK (payment_proof IS NULL OR payment_proof ~ '^pendaftaran/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$');
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_review_note_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_review_note_check CHECK (review_note IS NULL OR char_length(review_note) <= 300);

-- Catatan anti-spam formulir publik (hanya diakses fungsi; tanpa policy = tertutup untuk klien).
CREATE TABLE IF NOT EXISTS public.public_registration_log (
    id BIGSERIAL PRIMARY KEY,
    ip TEXT NOT NULL,
    event_id UUID,
    at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS public_registration_log_ip_idx ON public.public_registration_log (ip, at DESC);
ALTER TABLE public.public_registration_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_registration_log FROM anon, authenticated;

-- 2) Pendaftaran dibuka? (event disetujui, status "Pendaftaran dibuka", batas waktu belum lewat, belum lewat tanggal)
CREATE OR REPLACE FUNCTION public.event_registration_error(p_event_id UUID, p_add INTEGER DEFAULT 1)
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_today DATE := (now() AT TIME ZONE 'Asia/Jakarta')::date; v_count INTEGER;
BEGIN
    SELECT ev.approval_status, ev.status, ev.registration_deadline, ev.quota, ev.starts_at, ev.ends_at INTO e
      FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RETURN 'Event tidak ditemukan'; END IF;
    IF e.approval_status <> 'approved' OR e.status <> 'registration_open' THEN RETURN 'Pendaftaran event ini tidak dibuka'; END IF;
    IF e.registration_deadline IS NOT NULL AND v_today > e.registration_deadline THEN RETURN 'Pendaftaran sudah ditutup (lewat batas waktu)'; END IF;
    IF e.starts_at IS NOT NULL AND v_today > COALESCE(e.ends_at, e.starts_at) THEN RETURN 'Event sudah lewat'; END IF;
    IF e.quota IS NOT NULL THEN
        SELECT count(*) INTO v_count FROM public.event_participants ep
         WHERE ep.event_id = p_event_id AND ep.status NOT IN ('cancelled', 'rejected');
        IF v_count + GREATEST(p_add, 0) > e.quota THEN
            RETURN format('Kuota peserta tidak cukup (tersisa %s dari %s)', GREATEST(e.quota - v_count, 0), e.quota);
        END IF;
    END IF;
    RETURN NULL;
END;
$$;

-- Notifikasi untuk panitia event: penyelenggara cabang/klub, atau Pengprov (event provinsi).
CREATE OR REPLACE FUNCTION public.notify_event_organizer(p_event_id UUID, p_title TEXT, p_body TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT a.user_id, p_title, p_body, '/admin/peserta/' || e.id || '#konfirmasi', 'info'
    FROM public.events e
    JOIN public.admin_users a ON (
           (e.owner_level = 'klub' AND a.role = 'klub' AND a.klub_id = e.owner_klub_id)
        OR (e.owner_level = 'cabang' AND a.role = 'cabang' AND a.region = e.owner_region)
        OR (e.owner_level = 'provinsi' AND (a.role = 'superadmin'
            OR (a.role = 'admin' AND EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role = 'admin' AND rp.key = 'peserta.manage' AND rp.allowed)))))
    WHERE e.id = p_event_id AND a.user_id IS DISTINCT FROM auth.uid();
$$;

-- 3) Pengurus Klub mendaftarkan atlet klubnya. p_items: [{"athlete_id": "...", "class": "M14"}]
CREATE OR REPLACE FUNCTION public.klub_register(p_event_id UUID, p_items JSONB, p_proof TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_klub UUID := public.my_klub_id(); k RECORD; e RECORD; it JSONB; a RECORD; v_err TEXT; v_n INTEGER := 0; v_rows INTEGER;
    v_class TEXT; v_birth DATE; v_phone TEXT;
BEGIN
    IF COALESCE(public.current_admin_role(), '') <> 'klub' OR v_klub IS NULL THEN RAISE EXCEPTION 'Hanya akun Pengurus Klub yang bisa mendaftarkan atlet'; END IF;
    IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN RAISE EXCEPTION 'Pilih minimal satu atlet'; END IF;
    IF jsonb_array_length(p_items) > 200 THEN RAISE EXCEPTION 'Maksimal 200 atlet sekali daftar'; END IF;
    IF p_proof IS NOT NULL AND p_proof !~ ('^pendaftaran/' || p_event_id::text || '/') THEN RAISE EXCEPTION 'Bukti bayar tidak valid'; END IF;
    SELECT kl.id, kl.name, kl.registered INTO k FROM public.klub kl WHERE kl.id = v_klub;
    SELECT ev.title, ev.registration_mode, ev.owner_klub_id INTO e FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF e.registration_mode = 'internal' AND e.owner_klub_id IS DISTINCT FROM v_klub THEN RAISE EXCEPTION 'Event ini khusus atlet klub penyelenggara'; END IF;
    IF e.registration_mode = 'antar_klub' AND NOT COALESCE(k.registered, false) THEN
        RAISE EXCEPTION 'Klub Anda belum berstatus terdaftar di FONI DKI Jakarta, sehingga belum bisa mengikuti event antar klub';
    END IF;
    v_err := public.event_registration_error(p_event_id, jsonb_array_length(p_items));
    IF v_err IS NOT NULL THEN RAISE EXCEPTION '%', v_err; END IF;

    FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        SELECT at.id, at.name, at.gender, at.class, at.status INTO a
          FROM public.athletes at WHERE at.id = (it->>'athlete_id')::uuid AND at.klub_id = v_klub;
        IF NOT FOUND THEN RAISE EXCEPTION 'Atlet tidak ditemukan di klub Anda'; END IF;
        IF a.status = 'inactive' THEN RAISE EXCEPTION 'Atlet % berstatus tidak aktif', a.name; END IF;
        IF a.gender IS NULL OR a.gender NOT IN ('L', 'P') THEN RAISE EXCEPTION 'Jenis kelamin atlet % belum diisi', a.name; END IF;
        v_class := NULLIF(btrim(COALESCE(it->>'class', a.class, '')), '');
        IF v_class IS NOT NULL AND char_length(v_class) > 10 THEN RAISE EXCEPTION 'Kelas % terlalu panjang', v_class; END IF;
        SELECT pr.birth_date, pr.phone INTO v_birth, v_phone FROM public.athlete_profiles pr WHERE pr.athlete_id = a.id;
        INSERT INTO public.event_participants (event_id, athlete_id, klub_id, origin_type, name, gender, birth_year, phone, class,
                                               status, source, payment_proof, notes)
        VALUES (p_event_id, a.id, v_klub, 'klub', a.name, a.gender, EXTRACT(YEAR FROM v_birth)::int, left(v_phone, 30), v_class,
                'pending', 'sisdat', p_proof, NULLIF(left(btrim(COALESCE(p_notes, '')), 500), ''))
        ON CONFLICT (event_id, athlete_id) WHERE athlete_id IS NOT NULL DO NOTHING;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        v_n := v_n + v_rows;
    END LOOP;
    IF v_n > 0 THEN
        PERFORM public.notify_event_organizer(p_event_id, 'Pendaftaran peserta baru', format('%s mendaftarkan %s atlet · %s', k.name, v_n, e.title));
    END IF;
    RETURN v_n;
END;
$$;

-- Pendaftaran klub saya (semua event atau satu event).
CREATE OR REPLACE FUNCTION public.klub_registrations(p_event_id UUID DEFAULT NULL)
RETURNS TABLE (id UUID, event_id UUID, athlete_id UUID, name TEXT, gender TEXT, class TEXT, bib TEXT, status TEXT,
               payment_status TEXT, amount_due INTEGER, review_note TEXT, has_proof BOOLEAN, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.id, p.event_id, p.athlete_id, p.name, p.gender, p.class, p.bib, p.status,
           CASE WHEN e.is_paid THEN p.payment_status END, CASE WHEN e.is_paid THEN COALESCE(p.fee_amount, e.fee_amount) END,
           p.review_note, p.payment_proof IS NOT NULL, p.created_at
    FROM public.event_participants p JOIN public.events e ON e.id = p.event_id
    WHERE COALESCE(public.current_admin_role(), '') = 'klub' AND p.klub_id = public.my_klub_id()
      AND (p_event_id IS NULL OR p.event_id = p_event_id)
    ORDER BY p.created_at DESC, p.name;
$$;

-- Batalkan pendaftaran yang masih menunggu konfirmasi (dihapus).
CREATE OR REPLACE FUNCTION public.klub_cancel_registration(p_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status TEXT;
BEGIN
    SELECT ep.status INTO v_status FROM public.event_participants ep
     WHERE ep.id = p_id AND COALESCE(public.current_admin_role(), '') = 'klub' AND ep.klub_id = public.my_klub_id() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pendaftaran tidak ditemukan'; END IF;
    IF v_status NOT IN ('pending', 'rejected') THEN RAISE EXCEPTION 'Pendaftaran sudah dikonfirmasi panitia; hubungi panitia untuk membatalkan'; END IF;
    DELETE FROM public.event_participants WHERE id = p_id;
END;
$$;

-- Lampirkan bukti bayar ke pendaftaran klub (mis. menyusul setelah transfer).
CREATE OR REPLACE FUNCTION public.klub_attach_proof(p_event_id UUID, p_ids UUID[], p_proof TEXT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_n INTEGER;
BEGIN
    IF COALESCE(public.current_admin_role(), '') <> 'klub' THEN RAISE EXCEPTION 'Tidak berwenang'; END IF;
    IF p_proof IS NULL OR p_proof !~ ('^pendaftaran/' || p_event_id::text || '/') THEN RAISE EXCEPTION 'Bukti bayar tidak valid'; END IF;
    UPDATE public.event_participants SET payment_proof = p_proof
     WHERE event_id = p_event_id AND id = ANY (p_ids) AND klub_id = public.my_klub_id() AND payment_status = 'unpaid';
    GET DIAGNOSTICS v_n = ROW_COUNT;
    IF v_n > 0 THEN
        PERFORM public.notify_event_organizer(p_event_id, 'Bukti bayar diunggah',
            format('%s mengunggah bukti bayar untuk %s peserta', (SELECT name FROM public.klub WHERE id = public.my_klub_id()), v_n));
    END IF;
    RETURN v_n;
END;
$$;

-- 4) Formulir publik (event "Terbuka untuk umum"). Hanya service role (server memeriksa honeypot & mengirim IP).
CREATE OR REPLACE FUNCTION public.public_register(
    p_event_id UUID, p_name TEXT, p_gender TEXT, p_birth_year INTEGER, p_phone TEXT, p_email TEXT,
    p_origin_type TEXT, p_origin_name TEXT, p_class TEXT, p_emergency TEXT, p_proof TEXT, p_ip TEXT)
RETURNS TABLE (id UUID, ticket_code TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_err TEXT; v_name TEXT := btrim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g')); v_id UUID; v_code TEXT;
BEGIN
    SELECT ev.title, ev.registration_mode INTO e FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF e.registration_mode <> 'umum' THEN RAISE EXCEPTION 'Event ini tidak menerima pendaftaran umum; atlet klub didaftarkan oleh Pengurus Klub'; END IF;
    v_err := public.event_registration_error(p_event_id, 1);
    IF v_err IS NOT NULL THEN RAISE EXCEPTION '%', v_err; END IF;
    IF (SELECT count(*) FROM public.public_registration_log l WHERE l.ip = COALESCE(p_ip, '?') AND l.at > now() - interval '1 hour') >= 10 THEN
        RAISE EXCEPTION 'Terlalu banyak pendaftaran dari perangkat ini. Coba lagi dalam 1 jam';
    END IF;
    IF char_length(v_name) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Nama tidak valid'; END IF;
    IF p_gender NOT IN ('L', 'P') THEN RAISE EXCEPTION 'Pilih jenis kelamin'; END IF;
    IF p_origin_type NOT IN ('sekolah', 'instansi', 'komunitas', 'perorangan') THEN RAISE EXCEPTION 'Asal peserta tidak valid'; END IF;
    IF p_email IS NOT NULL AND p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Email tidak valid'; END IF;
    IF p_proof IS NOT NULL AND p_proof !~ ('^pendaftaran/' || p_event_id::text || '/') THEN RAISE EXCEPTION 'Bukti bayar tidak valid'; END IF;
    IF EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.status NOT IN ('cancelled', 'rejected')
               AND lower(ep.name) = lower(v_name) AND ep.birth_year IS NOT DISTINCT FROM p_birth_year) THEN
        RAISE EXCEPTION 'Peserta dengan nama dan tahun lahir ini sudah terdaftar';
    END IF;
    INSERT INTO public.public_registration_log (ip, event_id) VALUES (COALESCE(p_ip, '?'), p_event_id);
    INSERT INTO public.event_participants (event_id, origin_type, origin_name, name, gender, birth_year, phone, email, class,
                                           emergency_contact, status, source, payment_proof)
    VALUES (p_event_id, p_origin_type, NULLIF(left(btrim(COALESCE(p_origin_name, '')), 150), ''), v_name, p_gender, p_birth_year,
            NULLIF(left(btrim(COALESCE(p_phone, '')), 30), ''), NULLIF(lower(btrim(COALESCE(p_email, ''))), ''),
            NULLIF(left(btrim(COALESCE(p_class, '')), 10), ''), NULLIF(left(btrim(COALESCE(p_emergency, '')), 150), ''),
            'pending', 'public', p_proof)
    RETURNING event_participants.id, event_participants.ticket_code INTO v_id, v_code;
    PERFORM public.notify_event_organizer(p_event_id, 'Pendaftaran umum baru', format('%s mendaftar · %s', v_name, e.title));
    RETURN QUERY SELECT v_id, v_code;
END;
$$;

-- 5) Panitia menerima / menolak pendaftaran (masal). Hanya peserta yang boleh dikelola pemanggil.
CREATE OR REPLACE FUNCTION public.review_participants(p_ids UUID[], p_accept BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_note TEXT := NULLIF(left(btrim(COALESCE(p_note, '')), 300), ''); v_n INTEGER; r RECORD;
BEGIN
    IF NOT p_accept AND v_note IS NULL THEN RAISE EXCEPTION 'Isi alasan penolakan'; END IF;
    CREATE TEMP TABLE IF NOT EXISTS _reviewed (id UUID, event_id UUID, klub_id UUID) ON COMMIT DROP;
    TRUNCATE _reviewed;
    WITH upd AS (
        UPDATE public.event_participants ep SET
            status = CASE WHEN p_accept THEN 'registered' ELSE 'rejected' END,
            review_note = v_note, reviewed_at = now(), reviewed_by = auth.uid()
        WHERE ep.id = ANY (p_ids) AND ep.status = 'pending'
          AND (public.can_manage_participant(ep.klub_id) OR public.owns_event(ep.event_id))
        RETURNING ep.id, ep.event_id, ep.klub_id)
    INSERT INTO _reviewed SELECT * FROM upd;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    FOR r IN SELECT rv.event_id, rv.klub_id, count(*) AS n, e.title FROM _reviewed rv JOIN public.events e ON e.id = rv.event_id
              WHERE rv.klub_id IS NOT NULL GROUP BY rv.event_id, rv.klub_id, e.title LOOP
        INSERT INTO public.notifications (user_id, title, body, href, kind)
        SELECT a.user_id, CASE WHEN p_accept THEN 'Pendaftaran event diterima' ELSE 'Pendaftaran event ditolak' END,
               format('%s atlet · %s', r.n, r.title) || COALESCE(' · ' || v_note, ''),
               '/admin/daftar-event/' || r.event_id, CASE WHEN p_accept THEN 'success' ELSE 'warning' END
        FROM public.admin_users a WHERE a.role = 'klub' AND a.klub_id = r.klub_id;
    END LOOP;
    RETURN v_n;
END;
$$;

-- 6) Registrasi ulang: peserta pending/ditolak tidak ikut.
DROP FUNCTION IF EXISTS public.checkin_list(uuid);
CREATE FUNCTION public.checkin_list(p_event_id UUID)
RETURNS TABLE (id UUID, name TEXT, gender TEXT, class TEXT, bib TEXT, status TEXT, checked_in_at TIMESTAMPTZ,
               klub_name TEXT, region TEXT, origin_type TEXT, origin_name TEXT, has_athlete BOOLEAN, has_fidi BOOLEAN,
               member_no TEXT, ticket_code TEXT, notes TEXT,
               payment_status TEXT, amount_due INTEGER, paid_amount INTEGER, payment_method TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.id, p.name, p.gender, p.class, p.bib, p.status, p.checked_in_at,
           k.name, k.region, p.origin_type, p.origin_name, p.athlete_id IS NOT NULL, a.member_no IS NOT NULL,
           a.member_no, p.ticket_code, p.notes,
           CASE WHEN e.is_paid THEN p.payment_status ELSE NULL END,
           CASE WHEN e.is_paid THEN COALESCE(p.fee_amount, e.fee_amount) ELSE NULL END,
           CASE WHEN e.is_paid THEN p.paid_amount ELSE NULL END,
           CASE WHEN e.is_paid THEN p.payment_method ELSE NULL END
    FROM public.event_participants p
    JOIN public.events e ON e.id = p.event_id
    LEFT JOIN public.klub k ON k.id = p.klub_id
    LEFT JOIN public.athletes a ON a.id = p.athlete_id
    WHERE p.event_id = p_event_id AND p.status NOT IN ('pending', 'rejected')
      AND (
        (COALESCE(public.current_admin_role(), '') <> 'klub'
            AND (public.has_permission('registrasi.checkin') OR public.can_manage_participant(p.klub_id)))
        OR public.can_own_event(e.owner_level, e.owner_region, e.owner_klub_id))
    ORDER BY p.name;
$$;

CREATE OR REPLACE FUNCTION public.can_checkin_participant(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_participants ep
        WHERE ep.id = p_id AND ep.status NOT IN ('pending', 'rejected')
          AND ((COALESCE(public.current_admin_role(), '') <> 'klub' AND public.has_permission('registrasi.checkin'))
               OR public.owns_event(ep.event_id)));
$$;

-- 7) Hak eksekusi
DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['klub_register(uuid,jsonb,text,text)', 'klub_registrations(uuid)', 'klub_cancel_registration(uuid)',
                             'klub_attach_proof(uuid,uuid[],text)', 'review_participants(uuid[],boolean,text)', 'checkin_list(uuid)',
                             'can_checkin_participant(uuid)', 'event_registration_error(uuid,integer)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
    REVOKE ALL ON FUNCTION public.public_register(uuid,text,text,integer,text,text,text,text,text,text,text,text) FROM public, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.public_register(uuid,text,text,integer,text,text,text,text,text,text,text,text) TO service_role;
    REVOKE ALL ON FUNCTION public.notify_event_organizer(uuid,text,text) FROM public, anon, authenticated;
END $$;
