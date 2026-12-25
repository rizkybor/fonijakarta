-- =============================================================
-- 8200: Fasilitas pendaftaran online per event + jalur FiDi + penghapusan data peserta Non FiDi
--
--  A. Izin per event (events.online_registration: off | requested | approved | rejected)
--     - Event milik KLUB hanya boleh membuka pendaftaran online (formulir umum & jalur FiDi) setelah klub
--       mengajukan "Fasilitas pendaftaran online" dan Pengurus Provinsi (superadmin/admin) menyetujuinya.
--     - Event milik Pengprov & Pengcab tidak memerlukan izin ini (perilaku lama).
--     - Pemilik hanya bisa mengubah ke off/requested; setuju/tolak lewat RPC review_online_registration
--       (notifikasi ke klub). Pengajuan baru mengirim notifikasi ke Pengprov.
--     - Event klub "Terbuka untuk umum" yang sudah disetujui sebelum migrasi ini otomatis dianggap disetujui.
--
--  B. Jalur FiDi di formulir pendaftaran publik (event "Terbuka untuk umum")
--     - Atlet ber-FiDi AKTIF (athletes.member_no ada & status 'active') mendaftar sendiri dengan
--       nomor FiDi + tanggal lahir (dicocokkan dengan athlete_profiles.birth_date). Data terisi dari SISDAT.
--     - fidi_check: pratinjau (nama, klub, kelas) tanpa data pribadi; public_register_fidi: simpan pendaftaran.
--     - Pengaman tebak-tebakan: maks 10 percobaan gagal per IP per jam (fidi_lookup_log) + batas
--       10 pendaftaran per IP per jam (public_registration_log, sama dengan formulir umum).
--     - event_participants.source + 'fidi'.
--
--  C. Data peserta Non FiDi tanpa data atlet (athlete_id NULL) dihapus seperlunya setelah event selesai:
--     purge_guest_participants(p_days) mengosongkan WA, email, kontak darurat, catatan & bukti bayar
--     (nama, jenis kelamin, tahun lahir, kelas, asal tetap disimpan untuk hasil & verifikasi sertifikat).
--     Dipanggil cron /api/cron/data-peserta (service role) yang juga menghapus file bukti bayar di Storage.
--
-- Butuh migrasi 5500, 5800, 5900, 6700, 6900 & 7100. Idempoten: aman dijalankan ulang.
-- =============================================================

-- ---------- A. Izin pendaftaran online per event ----------
ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS online_registration TEXT NOT NULL DEFAULT 'off',
    ADD COLUMN IF NOT EXISTS online_registration_note TEXT,
    ADD COLUMN IF NOT EXISTS online_registration_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS online_registration_reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS online_registration_reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
DO $$ BEGIN
    ALTER TABLE public.events ADD CONSTRAINT events_online_registration_check
        CHECK (online_registration IN ('off', 'requested', 'approved', 'rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Event klub "Terbuka untuk umum" yang sudah tayang tetap berjalan seperti sebelumnya.
UPDATE public.events SET online_registration = 'approved', online_registration_reviewed_at = now()
 WHERE owner_level = 'klub' AND registration_mode = 'umum' AND approval_status = 'approved' AND online_registration = 'off';

-- Pendaftaran online (formulir umum/FiDi) boleh dibuka untuk event ini?
CREATE OR REPLACE FUNCTION public.event_online_registration_ok(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.events e WHERE e.id = p_event_id
                   AND (COALESCE(e.owner_level, 'provinsi') <> 'klub' OR e.online_registration = 'approved'));
$$;

-- Penjaga: pemilik (cabang/klub) hanya off/requested; Pengprov hanya lewat RPC review_online_registration.
CREATE OR REPLACE FUNCTION public.events_online_registration_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r TEXT := public.current_admin_role();
BEGIN
    IF current_setting('app.online_reg_review', true) = '1' OR auth.uid() IS NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' AND NEW.online_registration IS NOT DISTINCT FROM OLD.online_registration THEN
        NEW.online_registration_note := OLD.online_registration_note;
        NEW.online_registration_requested_at := OLD.online_registration_requested_at;
        NEW.online_registration_reviewed_at := OLD.online_registration_reviewed_at;
        NEW.online_registration_reviewed_by := OLD.online_registration_reviewed_by;
        RETURN NEW;
    END IF;
    IF r IN ('cabang', 'klub') THEN
        IF NEW.online_registration NOT IN ('off', 'requested') THEN
            RAISE EXCEPTION 'Fasilitas pendaftaran online hanya dapat disetujui Pengurus Provinsi';
        END IF;
        IF NEW.online_registration = 'requested' AND COALESCE(NEW.owner_level, '') <> 'klub' THEN NEW.online_registration := 'off'; END IF;
        IF NEW.online_registration = 'requested' THEN
            NEW.online_registration_requested_at := now();
            NEW.online_registration_note := NULL; NEW.online_registration_reviewed_at := NULL; NEW.online_registration_reviewed_by := NULL;
        END IF;
    ELSE
        -- Pengprov: status hanya berubah lewat review_online_registration.
        IF TG_OP = 'UPDATE' THEN
            NEW.online_registration := OLD.online_registration; NEW.online_registration_note := OLD.online_registration_note;
            NEW.online_registration_requested_at := OLD.online_registration_requested_at;
            NEW.online_registration_reviewed_at := OLD.online_registration_reviewed_at;
            NEW.online_registration_reviewed_by := OLD.online_registration_reviewed_by;
        ELSE
            NEW.online_registration := 'off';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_events_online_registration_guard ON public.events;
CREATE TRIGGER trg_events_online_registration_guard BEFORE INSERT OR UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.events_online_registration_guard();   -- berjalan setelah trg_events_approval_guard (urutan nama)

-- Notifikasi ke Pengprov saat klub mengajukan fasilitas.
CREATE OR REPLACE FUNCTION public.events_online_registration_notify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.online_registration = 'requested' AND (TG_OP = 'INSERT' OR OLD.online_registration IS DISTINCT FROM 'requested') THEN
        INSERT INTO public.notifications (user_id, title, body, href, kind)
        SELECT a.user_id, 'Pengajuan fasilitas pendaftaran online',
               format('%s · %s', NEW.title, COALESCE((SELECT k.name FROM public.klub k WHERE k.id = NEW.owner_klub_id), 'Klub')),
               '/admin/events/' || NEW.id || '#pendaftaran-online', 'info'
        FROM public.admin_users a
        WHERE (a.role = 'superadmin'
               OR (a.role = 'admin' AND EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role = 'admin' AND rp.key = 'events.review' AND rp.allowed)))
          AND a.user_id IS DISTINCT FROM auth.uid();
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_events_online_registration_notify ON public.events;
CREATE TRIGGER trg_events_online_registration_notify AFTER INSERT OR UPDATE OF online_registration ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.events_online_registration_notify();

-- Pengprov menyetujui / menolak fasilitas (alasan wajib bila menolak).
CREATE OR REPLACE FUNCTION public.review_online_registration(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_note TEXT := NULLIF(btrim(COALESCE(p_note, '')), ''); v_status TEXT;
BEGIN
    IF COALESCE(public.current_admin_role(), '') NOT IN ('superadmin', 'admin') OR NOT public.has_permission('events.review') THEN
        RAISE EXCEPTION 'Hanya Pengurus Provinsi yang dapat menyetujui fasilitas pendaftaran online';
    END IF;
    SELECT ev.id, ev.title, ev.owner_level, ev.owner_klub_id, ev.online_registration INTO e
      FROM public.events ev WHERE ev.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF COALESCE(e.owner_level, '') <> 'klub' THEN RAISE EXCEPTION 'Fasilitas ini hanya untuk event milik klub'; END IF;
    IF NOT p_approve AND v_note IS NULL THEN RAISE EXCEPTION 'Isi alasan penolakan'; END IF;
    IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN RAISE EXCEPTION 'Catatan maksimal 500 karakter'; END IF;
    IF p_approve AND e.online_registration = 'approved' THEN RETURN 'approved'; END IF;
    IF e.online_registration NOT IN ('requested', 'approved') THEN RAISE EXCEPTION 'Klub belum mengajukan fasilitas pendaftaran online'; END IF;
    v_status := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
    PERFORM set_config('app.online_reg_review', '1', true);
    UPDATE public.events SET online_registration = v_status, online_registration_note = v_note,
           online_registration_reviewed_at = now(), online_registration_reviewed_by = auth.uid()
     WHERE id = p_id;
    PERFORM set_config('app.online_reg_review', '0', true);
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT a.user_id, CASE WHEN p_approve THEN 'Fasilitas pendaftaran online disetujui' ELSE 'Fasilitas pendaftaran online ditolak' END,
           e.title || COALESCE(' · ' || v_note, ''), '/admin/events/' || e.id, CASE WHEN p_approve THEN 'success' ELSE 'warning' END
    FROM public.admin_users a WHERE a.role = 'klub' AND a.klub_id = e.owner_klub_id;
    RETURN v_status;
END;
$$;

-- ---------- B. Jalur FiDi ----------
DO $$
DECLARE c TEXT;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
              WHERE conrelid = 'public.event_participants'::regclass AND contype = 'c'
                AND pg_get_constraintdef(oid) ILIKE '%source%' AND pg_get_constraintdef(oid) ILIKE '%sisdat%' LOOP
        EXECUTE format('ALTER TABLE public.event_participants DROP CONSTRAINT %I', c);
    END LOOP;
    ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_source_check
        CHECK (source IN ('manual', 'import', 'onsite', 'sisdat', 'public', 'fidi'));
END $$;

CREATE TABLE IF NOT EXISTS public.fidi_lookup_log (
    id  BIGSERIAL PRIMARY KEY,
    ip  TEXT NOT NULL,
    ok  BOOLEAN NOT NULL,
    at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fidi_lookup_log_ip_idx ON public.fidi_lookup_log (ip, at DESC);
ALTER TABLE public.fidi_lookup_log ENABLE ROW LEVEL SECURITY;   -- tanpa policy: hanya service role / fungsi definer

-- "FIDI-A-P-00012", "fidi a p 00012", "A-P-00012" → "FIDI-A-P-00012"
CREATE OR REPLACE FUNCTION public.fidi_normalize(p TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN v ~ '^FIDI-' THEN v ELSE 'FIDI-' || v END
    FROM (SELECT regexp_replace(regexp_replace(upper(btrim(COALESCE(p, ''))), '[\s_]+', '-', 'g'), '-+', '-', 'g') AS v) s;
$$;

-- Cocokkan FiDi + tanggal lahir (internal). Mencatat setiap percobaan; kegagalan dikembalikan di kolom err
-- (bukan exception) agar catatan percobaan gagal tidak ikut dibatalkan dan batas per IP benar-benar berlaku.
CREATE OR REPLACE FUNCTION public.fidi_match(p_member_no TEXT, p_birth_date DATE, p_ip TEXT)
RETURNS TABLE (athlete_id UUID, klub_id UUID, klub_name TEXT, name TEXT, gender TEXT, birth_date DATE, phone TEXT, email TEXT, err TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ip TEXT := COALESCE(NULLIF(p_ip, ''), '?'); a RECORD; v_found BOOLEAN;
BEGIN
    IF (SELECT count(*) FROM public.fidi_lookup_log l WHERE l.ip = v_ip AND NOT l.ok AND l.at > now() - interval '1 hour') >= 10 THEN
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::DATE, NULL::TEXT, NULL::TEXT,
            'Terlalu banyak percobaan FiDi dari perangkat ini. Coba lagi dalam 1 jam, atau daftar lewat jalur Non FiDi'::TEXT;
        RETURN;
    END IF;
    SELECT at.id AS aid, at.klub_id AS kid, k.name AS kname, at.name AS aname, at.gender AS agender, at.status AS astatus,
           pr.birth_date AS bdate, pr.phone AS aphone, pr.email AS aemail INTO a
      FROM public.athletes at
      JOIN public.athlete_profiles pr ON pr.athlete_id = at.id
      LEFT JOIN public.klub k ON k.id = at.klub_id
     WHERE p_birth_date IS NOT NULL AND at.member_no = public.fidi_normalize(p_member_no) AND pr.birth_date = p_birth_date
     LIMIT 1;
    v_found := FOUND;
    INSERT INTO public.fidi_lookup_log (ip, ok) VALUES (v_ip, v_found);
    IF NOT v_found THEN
        RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::DATE, NULL::TEXT, NULL::TEXT,
            'Nomor FiDi dan tanggal lahir tidak cocok. Periksa kembali, atau daftar lewat jalur Non FiDi'::TEXT;
        RETURN;
    END IF;
    RETURN QUERY SELECT a.aid, a.kid, a.kname, a.aname, a.agender, a.bdate, a.aphone, a.aemail,
        CASE WHEN a.astatus <> 'active' THEN format('FiDi atas nama %s belum aktif. Hubungi Pengurus Klub atau Pengcab, atau daftar lewat jalur Non FiDi', a.aname)
             WHEN a.agender IS NULL OR a.agender NOT IN ('L', 'P') THEN 'Jenis kelamin di data FiDi belum diisi. Hubungi Pengurus Klub Anda'
             END;
END;
$$;

-- Syarat event untuk jalur FiDi (sama dengan formulir umum + izin per event).
CREATE OR REPLACE FUNCTION public.fidi_event_error(p_event_id UUID)
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_mode TEXT;
BEGIN
    SELECT ev.registration_mode INTO v_mode FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RETURN 'Event tidak ditemukan'; END IF;
    IF v_mode <> 'umum' THEN RETURN 'Event ini tidak menerima pendaftaran online; atlet didaftarkan oleh Pengurus Klub'; END IF;
    IF NOT public.event_online_registration_ok(p_event_id) THEN RETURN 'Pendaftaran online event ini belum disetujui Pengurus Provinsi'; END IF;
    RETURN public.event_registration_error(p_event_id, 1);
END;
$$;

-- Pratinjau: pemilik FiDi & kelas yang akan dipakai (tanpa WA/email/tanggal lahir). err terisi bila gagal.
CREATE OR REPLACE FUNCTION public.fidi_check(p_event_id UUID, p_member_no TEXT, p_birth_date DATE, p_ip TEXT)
RETURNS TABLE (name TEXT, klub_name TEXT, gender TEXT, class TEXT, already BOOLEAN, err TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_err TEXT; m RECORD; v_classes TEXT[]; v_start DATE; v_class TEXT;
BEGIN
    v_err := public.fidi_event_error(p_event_id);
    IF v_err IS NOT NULL THEN RETURN QUERY SELECT NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, false, v_err; RETURN; END IF;
    SELECT * INTO m FROM public.fidi_match(p_member_no, p_birth_date, p_ip);
    IF m.err IS NOT NULL THEN RETURN QUERY SELECT NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, false, m.err; RETURN; END IF;
    SELECT ev.classes, COALESCE(ev.starts_at, current_date) INTO v_classes, v_start FROM public.events ev WHERE ev.id = p_event_id;
    v_class := CASE WHEN public.event_gender_mode(v_classes) THEN CASE m.gender WHEN 'L' THEN 'Men' ELSE 'Women' END
                    ELSE public.age_class(m.gender, date_part('year', age(v_start, m.birth_date))::INT) END;
    -- Sama dengan trigger fit_participant_class: kelas yang tidak dibuka diganti kelas terdekat yang dibuka.
    IF v_class IS NOT NULL AND cardinality(COALESCE(v_classes, '{}'::TEXT[])) > 0 AND NOT (v_class = ANY (v_classes)) THEN
        v_class := public.event_fit_class(v_class, v_classes);
    END IF;
    RETURN QUERY SELECT m.name, m.klub_name, m.gender, v_class,
        EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.athlete_id = m.athlete_id
                AND ep.status NOT IN ('cancelled', 'rejected')),
        NULL::TEXT;
END;
$$;

-- Simpan pendaftaran jalur FiDi (status menunggu konfirmasi panitia). email = tujuan tiket (hanya untuk server).
CREATE OR REPLACE FUNCTION public.public_register_fidi(p_event_id UUID, p_member_no TEXT, p_birth_date DATE, p_email TEXT, p_proof TEXT, p_ip TEXT)
RETURNS TABLE (id UUID, ticket_code TEXT, name TEXT, email TEXT, err TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_err TEXT; m RECORD; v_title TEXT; v_email TEXT; v_id UUID; v_code TEXT; v_ip TEXT := COALESCE(NULLIF(p_ip, ''), '?');
BEGIN
    v_err := public.fidi_event_error(p_event_id);
    IF v_err IS NULL AND (SELECT count(*) FROM public.public_registration_log l WHERE l.ip = v_ip AND l.at > now() - interval '1 hour') >= 10 THEN
        v_err := 'Terlalu banyak pendaftaran dari perangkat ini. Coba lagi dalam 1 jam';
    END IF;
    IF v_err IS NULL AND p_email IS NOT NULL AND p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN v_err := 'Email tidak valid'; END IF;
    IF v_err IS NULL AND p_proof IS NOT NULL AND p_proof !~ ('^pendaftaran/' || p_event_id::text || '/') THEN v_err := 'Bukti bayar tidak valid'; END IF;
    IF v_err IS NOT NULL THEN RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, v_err; RETURN; END IF;

    SELECT * INTO m FROM public.fidi_match(p_member_no, p_birth_date, p_ip);
    IF m.err IS NOT NULL THEN RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, m.err; RETURN; END IF;
    IF EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.athlete_id = m.athlete_id
               AND ep.status NOT IN ('cancelled', 'rejected')) THEN
        RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, format('%s sudah terdaftar di event ini', m.name); RETURN;
    END IF;
    -- Pendaftaran lama yang dibatalkan/ditolak (belum hadir) dihapus agar bisa mendaftar ulang (indeks unik event + atlet).
    DELETE FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.athlete_id = m.athlete_id
       AND ep.status IN ('cancelled', 'rejected') AND ep.checked_in_at IS NULL;
    SELECT ev.title INTO v_title FROM public.events ev WHERE ev.id = p_event_id;
    v_email := COALESCE(NULLIF(lower(btrim(COALESCE(p_email, ''))), ''), NULLIF(lower(btrim(COALESCE(m.email, ''))), ''));
    INSERT INTO public.public_registration_log (ip, event_id) VALUES (v_ip, p_event_id);
    INSERT INTO public.event_participants (event_id, athlete_id, klub_id, origin_type, name, gender, birth_year, phone, email, class,
                                           status, source, payment_proof)
    VALUES (p_event_id, m.athlete_id, m.klub_id, 'klub', m.name, m.gender, EXTRACT(YEAR FROM m.birth_date)::INT,
            left(m.phone, 30), v_email, NULL, 'pending', 'fidi', p_proof)
    RETURNING event_participants.id, event_participants.ticket_code INTO v_id, v_code;
    PERFORM public.notify_event_organizer(p_event_id, 'Pendaftaran FiDi baru', format('%s (%s) mendaftar · %s', m.name, COALESCE(m.klub_name, 'FiDi'), v_title));
    RETURN QUERY SELECT v_id, v_code, m.name, v_email, NULL::TEXT;
END;
$$;

-- Formulir umum (Non FiDi): sama dengan migrasi 5900 + izin per event.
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
    IF NOT public.event_online_registration_ok(p_event_id) THEN RAISE EXCEPTION 'Pendaftaran online event ini belum disetujui Pengurus Provinsi'; END IF;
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

-- ---------- C. Penghapusan data peserta Non FiDi tanpa data atlet ----------
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS guest_data_purged_at TIMESTAMPTZ;

-- Kosongkan data kontak peserta tanpa data atlet (athlete_id NULL) untuk event yang selesai > p_days hari lalu.
-- Mengembalikan path bukti bayar agar file di Storage ikut dihapus pemanggil.
CREATE OR REPLACE FUNCTION public.purge_guest_participants(p_days INTEGER DEFAULT 30)
RETURNS TABLE (id UUID, payment_proof TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_today DATE := (now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
    RETURN QUERY
    WITH target AS (
        SELECT ep.id, ep.payment_proof FROM public.event_participants ep
        JOIN public.events ev ON ev.id = ep.event_id
        WHERE ep.athlete_id IS NULL AND ep.guest_data_purged_at IS NULL
          AND COALESCE(ev.ends_at, ev.starts_at) IS NOT NULL
          AND COALESCE(ev.ends_at, ev.starts_at) < v_today - GREATEST(COALESCE(p_days, 30), 0)
        FOR UPDATE OF ep
    ), upd AS (
        UPDATE public.event_participants ep SET phone = NULL, email = NULL, emergency_contact = NULL, notes = NULL,
               payment_proof = NULL, guest_data_purged_at = now()
        FROM target t WHERE ep.id = t.id
        RETURNING ep.id
    )
    SELECT t.id, t.payment_proof FROM target t JOIN upd u ON u.id = t.id;
END;
$$;

-- ---------- Hak eksekusi ----------
DO $$ BEGIN
    REVOKE ALL ON FUNCTION public.fidi_match(text, date, text) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.fidi_event_error(uuid) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.fidi_check(uuid, text, date, text) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.public_register_fidi(uuid, text, date, text, text, text) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.purge_guest_participants(integer) FROM public, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.fidi_check(uuid, text, date, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.public_register_fidi(uuid, text, date, text, text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.purge_guest_participants(integer) TO service_role;
    REVOKE ALL ON FUNCTION public.public_register(uuid,text,text,integer,text,text,text,text,text,text,text,text) FROM public, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.public_register(uuid,text,text,integer,text,text,text,text,text,text,text,text) TO service_role;
    REVOKE ALL ON FUNCTION public.review_online_registration(uuid, boolean, text) FROM public, anon;
    GRANT EXECUTE ON FUNCTION public.review_online_registration(uuid, boolean, text) TO authenticated;
END $$;
