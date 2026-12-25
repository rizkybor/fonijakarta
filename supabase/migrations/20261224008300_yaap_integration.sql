-- =============================================================
-- 8300: Integrasi YAAP (platform tiket & pembayaran)
--
--  Pembagian peran: SISDAT = data atlet, izin event, peserta, hasil & sertifikat;
--  YAAP = pembayaran (Xendit VA/QRIS), BIB & tiket, check-in di lokasi.
--
--  - events.yaap_event_id: event SISDAT ditautkan ke event Sports di YAAP. Diisi penyelenggara;
--    untuk event klub, mengubah tautan setelah fasilitas disetujui mengembalikan status ke "requested"
--    (harus ditinjau ulang Pengprov).
--  - event_participants.source + 'yaap', external_ref (mis. "yaap:<id peserta YAAP>") unik per event:
--    kiriman ulang dari YAAP tidak menggandakan peserta.
--  - yaap_fidi_check: sama dengan fidi_check (8200) + athlete_id, untuk token FiDi yang ditandatangani server.
--  - yaap_register: simpan peserta yang SUDAH LUNAS di YAAP (status terdaftar, pembayaran lunas).
--  - yaap_checkin: tandai hadir dari gate YAAP.
--  - events.yaap_paid: status gratis/berbayar event YAAP, dilaporkan YAAP saat menautkan & setiap event diubah
--    (bawaan true = berbayar, aman). Event YAAP berbayar menutup jalur pendaftaran akun klub di SISDAT
--    (klub_register) agar atlet klub mendaftar & membayar di YAAP; klub penyelenggara & panitia tetap bisa.
--  Semua RPC hanya untuk service role (dipanggil route /api/integrasi/yaap/* yang memverifikasi tanda tangan HMAC).
--
-- Butuh migrasi 8200. Idempoten: aman dijalankan ulang.
-- =============================================================

-- ---------- Tautan event ----------
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS yaap_event_id TEXT;
DO $$ BEGIN
    ALTER TABLE public.events ADD CONSTRAINT events_yaap_event_id_check
        CHECK (yaap_event_id IS NULL OR yaap_event_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS events_yaap_event_key ON public.events (yaap_event_id) WHERE yaap_event_id IS NOT NULL;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS yaap_paid BOOLEAN NOT NULL DEFAULT true;

-- Event YAAP berbayar: akun klub (bukan klub penyelenggara) tidak bisa mendaftarkan atlet lewat SISDAT.
CREATE OR REPLACE FUNCTION public.event_participants_yaap_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD;
BEGIN
    IF auth.uid() IS NULL OR COALESCE(public.current_admin_role(), '') <> 'klub' THEN RETURN NEW; END IF;
    SELECT ev.yaap_event_id, ev.yaap_paid, ev.owner_klub_id INTO e FROM public.events ev WHERE ev.id = NEW.event_id;
    IF e.yaap_event_id IS NOT NULL AND e.yaap_paid AND e.owner_klub_id IS DISTINCT FROM public.my_klub_id() THEN
        RAISE EXCEPTION 'Pendaftaran event ini lewat YAAP (pembayaran online). Atlet ber-FiDi mendaftar di YAAP dengan nomor FiDi.'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_event_participants_yaap_guard ON public.event_participants;
CREATE TRIGGER trg_event_participants_yaap_guard BEFORE INSERT ON public.event_participants
    FOR EACH ROW EXECUTE FUNCTION public.event_participants_yaap_guard();

-- Penjaga fasilitas (8200) + aturan tautan YAAP.
CREATE OR REPLACE FUNCTION public.events_online_registration_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r TEXT := public.current_admin_role();
BEGIN
    IF current_setting('app.online_reg_review', true) = '1' OR auth.uid() IS NULL THEN RETURN NEW; END IF;
    -- Klub mengganti tautan YAAP pada fasilitas yang sudah disetujui -> ditinjau ulang.
    IF TG_OP = 'UPDATE' AND r IN ('cabang', 'klub') AND COALESCE(NEW.owner_level, '') = 'klub'
       AND NEW.yaap_event_id IS DISTINCT FROM OLD.yaap_event_id
       AND OLD.online_registration = 'approved' AND NEW.online_registration = 'approved' THEN
        NEW.online_registration := 'requested';
    END IF;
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

-- ---------- Peserta dari YAAP ----------
DO $$
DECLARE c TEXT;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
              WHERE conrelid = 'public.event_participants'::regclass AND contype = 'c'
                AND pg_get_constraintdef(oid) ILIKE '%source%' AND pg_get_constraintdef(oid) ILIKE '%sisdat%' LOOP
        EXECUTE format('ALTER TABLE public.event_participants DROP CONSTRAINT %I', c);
    END LOOP;
    ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_source_check
        CHECK (source IN ('manual', 'import', 'onsite', 'sisdat', 'public', 'fidi', 'yaap'));
END $$;

ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS external_ref TEXT;
DO $$ BEGIN
    ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_external_ref_check
        CHECK (external_ref IS NULL OR char_length(external_ref) <= 80);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS event_participants_external_ref_key
    ON public.event_participants (event_id, external_ref) WHERE external_ref IS NOT NULL;

-- Event yang boleh menerima pendaftaran lewat YAAP (dipakai saat menautkan & menerima data).
CREATE OR REPLACE FUNCTION public.yaap_event_error(p_event_id UUID, p_yaap_event_id TEXT)
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD;
BEGIN
    SELECT ev.yaap_event_id, ev.registration_mode, COALESCE(ev.approval_status, 'approved') AS approval INTO e
      FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RETURN 'Event SISDAT tidak ditemukan'; END IF;
    IF e.yaap_event_id IS DISTINCT FROM lower(p_yaap_event_id) THEN RETURN 'Event SISDAT ini tidak ditautkan ke event YAAP tersebut'; END IF;
    IF e.approval <> 'approved' THEN RETURN 'Event SISDAT belum disetujui'; END IF;
    IF e.registration_mode <> 'umum' THEN RETURN 'Event SISDAT tidak dibuka untuk pendaftaran umum'; END IF;
    IF NOT public.event_online_registration_ok(p_event_id) THEN RETURN 'Fasilitas pendaftaran online event ini belum disetujui Pengurus Provinsi'; END IF;
    RETURN NULL;
END;
$$;

-- Verifikasi FiDi untuk YAAP: seperti fidi_check + athlete_id (hanya untuk ditandatangani server SISDAT, tidak pernah ke browser).
CREATE OR REPLACE FUNCTION public.yaap_fidi_check(p_event_id UUID, p_member_no TEXT, p_birth_date DATE, p_ip TEXT)
RETURNS TABLE (athlete_id UUID, member_no TEXT, name TEXT, klub_name TEXT, gender TEXT, class TEXT, already BOOLEAN, err TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_err TEXT; m RECORD; c RECORD;
BEGIN
    SELECT * INTO c FROM public.fidi_check(p_event_id, p_member_no, p_birth_date, p_ip);
    IF c.err IS NOT NULL THEN
        RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, false, c.err; RETURN;
    END IF;
    -- fidi_check sudah mencatat percobaan; ambil id atlet tanpa mencatat ulang.
    SELECT a.id, a.member_no INTO m FROM public.athletes a JOIN public.athlete_profiles pr ON pr.athlete_id = a.id
     WHERE a.member_no = public.fidi_normalize(p_member_no) AND pr.birth_date = p_birth_date LIMIT 1;
    RETURN QUERY SELECT m.id, m.member_no, c.name, c.klub_name, c.gender, c.class, c.already, NULL::TEXT;
END;
$$;

-- Simpan peserta yang sudah lunas di YAAP. Idempoten per external_ref.
CREATE OR REPLACE FUNCTION public.yaap_register(
    p_event_id UUID, p_yaap_event_id TEXT, p_external_ref TEXT, p_athlete_id UUID,
    p_name TEXT, p_gender TEXT, p_birth_year INTEGER, p_class TEXT, p_email TEXT, p_phone TEXT,
    p_bib TEXT, p_amount INTEGER, p_channel TEXT, p_payment_ref TEXT, p_paid_at TIMESTAMPTZ)
RETURNS TABLE (id UUID, created BOOLEAN, err TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_err TEXT; v_id UUID; a RECORD; v_title TEXT;
    v_name TEXT := btrim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g'));
    v_email TEXT := NULLIF(lower(btrim(COALESCE(p_email, ''))), '');
    v_phone TEXT := NULLIF(left(btrim(COALESCE(p_phone, '')), 30), '');
    v_bib TEXT := NULLIF(btrim(COALESCE(p_bib, '')), '');
    v_amount INTEGER := GREATEST(COALESCE(p_amount, 0), 0);
    v_method TEXT := CASE upper(COALESCE(p_channel, '')) WHEN 'QRIS' THEN 'qris' WHEN 'VA' THEN 'transfer' ELSE 'lainnya' END;
    v_class TEXT := NULLIF(left(btrim(COALESCE(p_class, '')), 10), '');
BEGIN
    IF p_external_ref IS NULL OR p_external_ref !~ '^yaap:[0-9a-f-]{36}$' THEN
        RETURN QUERY SELECT NULL::UUID, false, 'external_ref tidak valid'::TEXT; RETURN;
    END IF;
    -- Sudah pernah diterima: perbarui BIB/pembayaran saja.
    SELECT ep.id INTO v_id FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.external_ref = p_external_ref;
    IF v_id IS NOT NULL THEN
        UPDATE public.event_participants ep SET
            bib = COALESCE(CASE WHEN v_bib IS NOT NULL AND char_length(v_bib) <= 12
                                     AND NOT EXISTS (SELECT 1 FROM public.event_participants x WHERE x.event_id = p_event_id AND lower(x.bib) = lower(v_bib) AND x.id <> v_id)
                                THEN v_bib END, ep.bib),
            payment_status = CASE WHEN v_amount > 0 THEN 'paid' ELSE 'waived' END, paid_amount = v_amount,
            paid_at = COALESCE(p_paid_at, ep.paid_at, now()), payment_method = v_method, payment_ref = left(p_payment_ref, 150)
        WHERE ep.id = v_id;
        RETURN QUERY SELECT v_id, false, NULL::TEXT; RETURN;
    END IF;

    v_err := public.yaap_event_error(p_event_id, p_yaap_event_id);
    IF v_err IS NOT NULL THEN RETURN QUERY SELECT NULL::UUID, false, v_err; RETURN; END IF;
    IF v_bib IS NOT NULL AND (char_length(v_bib) > 12 OR EXISTS (
        SELECT 1 FROM public.event_participants x WHERE x.event_id = p_event_id AND lower(x.bib) = lower(v_bib))) THEN
        v_bib := NULL;   -- BIB YAAP terlalu panjang / bentrok: panitia mengisi manual.
    END IF;
    SELECT ev.title INTO v_title FROM public.events ev WHERE ev.id = p_event_id;

    IF p_athlete_id IS NOT NULL THEN
        SELECT at.id, at.klub_id, at.name, at.gender, at.status, at.member_no, pr.birth_date INTO a
          FROM public.athletes at LEFT JOIN public.athlete_profiles pr ON pr.athlete_id = at.id WHERE at.id = p_athlete_id;
        IF a.id IS NULL OR a.member_no IS NULL OR a.gender NOT IN ('L', 'P') THEN
            RETURN QUERY SELECT NULL::UUID, false, 'Atlet FiDi tidak ditemukan'::TEXT; RETURN;
        END IF;
        v_name := a.name;
        -- Atlet sudah tercatat lewat jalur lain (mis. didaftarkan klub): tautkan ke pembayaran YAAP.
        SELECT ep.id INTO v_id FROM public.event_participants ep
         WHERE ep.event_id = p_event_id AND ep.athlete_id = a.id AND ep.status NOT IN ('cancelled', 'rejected');
        IF v_id IS NOT NULL THEN
            UPDATE public.event_participants ep SET external_ref = p_external_ref, status = CASE WHEN ep.status = 'pending' THEN 'registered' ELSE ep.status END,
                   payment_status = CASE WHEN v_amount > 0 THEN 'paid' ELSE 'waived' END, paid_amount = v_amount,
                   paid_at = COALESCE(p_paid_at, now()), payment_method = v_method, payment_ref = left(p_payment_ref, 150),
                   bib = COALESCE(ep.bib, v_bib), email = COALESCE(ep.email, v_email)
             WHERE ep.id = v_id AND ep.external_ref IS NULL;
            IF NOT FOUND THEN RETURN QUERY SELECT NULL::UUID, false, format('%s sudah terdaftar lewat YAAP dengan pesanan lain', v_name); RETURN; END IF;
            RETURN QUERY SELECT v_id, false, NULL::TEXT; RETURN;
        END IF;
        DELETE FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.athlete_id = a.id
           AND ep.status IN ('cancelled', 'rejected') AND ep.checked_in_at IS NULL;
        INSERT INTO public.event_participants (event_id, athlete_id, klub_id, origin_type, name, gender, birth_year, phone, email, class, bib,
                                               status, source, external_ref, payment_status, fee_amount, paid_amount, paid_at, payment_method, payment_ref)
        VALUES (p_event_id, a.id, a.klub_id, 'klub', a.name, a.gender, EXTRACT(YEAR FROM a.birth_date)::INT, v_phone, v_email, NULL, v_bib,
                'registered', 'yaap', p_external_ref, CASE WHEN v_amount > 0 THEN 'paid' ELSE 'waived' END, v_amount, v_amount,
                COALESCE(p_paid_at, now()), v_method, left(p_payment_ref, 150))
        RETURNING event_participants.id INTO v_id;
    ELSE
        IF char_length(v_name) NOT BETWEEN 2 AND 120 THEN RETURN QUERY SELECT NULL::UUID, false, 'Nama tidak valid'::TEXT; RETURN; END IF;
        IF p_gender IS NULL OR p_gender NOT IN ('L', 'P') THEN RETURN QUERY SELECT NULL::UUID, false, 'Jenis kelamin tidak valid'::TEXT; RETURN; END IF;
        IF p_birth_year IS NOT NULL AND p_birth_year NOT BETWEEN 1900 AND 2100 THEN RETURN QUERY SELECT NULL::UUID, false, 'Tahun lahir tidak valid'::TEXT; RETURN; END IF;
        BEGIN
            INSERT INTO public.event_participants (event_id, origin_type, name, gender, birth_year, phone, email, class, bib,
                                                   status, source, external_ref, payment_status, fee_amount, paid_amount, paid_at, payment_method, payment_ref)
            VALUES (p_event_id, 'perorangan', v_name, p_gender, p_birth_year, v_phone, v_email, v_class, v_bib,
                    'registered', 'yaap', p_external_ref, CASE WHEN v_amount > 0 THEN 'paid' ELSE 'waived' END, v_amount, v_amount,
                    COALESCE(p_paid_at, now()), v_method, left(p_payment_ref, 150))
            RETURNING event_participants.id INTO v_id;
        EXCEPTION WHEN check_violation THEN
            -- Kelas dari kategori YAAP tidak dibuka di SISDAT: simpan tanpa kelas, panitia menyesuaikan.
            INSERT INTO public.event_participants (event_id, origin_type, name, gender, birth_year, phone, email, class, bib, notes,
                                                   status, source, external_ref, payment_status, fee_amount, paid_amount, paid_at, payment_method, payment_ref)
            VALUES (p_event_id, 'perorangan', v_name, p_gender, p_birth_year, v_phone, v_email, NULL, v_bib,
                    left(format('Kategori YAAP: %s (kelas tidak dibuka di SISDAT)', COALESCE(v_class, '-')), 500),
                    'registered', 'yaap', p_external_ref, CASE WHEN v_amount > 0 THEN 'paid' ELSE 'waived' END, v_amount, v_amount,
                    COALESCE(p_paid_at, now()), v_method, left(p_payment_ref, 150))
            RETURNING event_participants.id INTO v_id;
        END;
    END IF;
    PERFORM public.notify_event_organizer(p_event_id, 'Peserta baru dari YAAP', format('%s · %s', v_name, v_title));
    RETURN QUERY SELECT v_id, true, NULL::TEXT;
END;
$$;

-- Check-in dari gate YAAP.
CREATE OR REPLACE FUNCTION public.yaap_checkin(p_event_id UUID, p_external_ref TEXT, p_at TIMESTAMPTZ)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status TEXT;
BEGIN
    SELECT ep.status INTO v_status FROM public.event_participants ep WHERE ep.event_id = p_event_id AND ep.external_ref = p_external_ref;
    IF NOT FOUND THEN RETURN 'not_found'; END IF;
    IF v_status = 'checked_in' THEN RETURN 'already'; END IF;
    IF v_status NOT IN ('registered', 'no_show') THEN RETURN 'status_' || v_status; END IF;
    UPDATE public.event_participants SET status = 'checked_in', checked_in_at = COALESCE(p_at, now())
     WHERE event_id = p_event_id AND external_ref = p_external_ref;
    RETURN 'ok';
END;
$$;

DO $$ BEGIN
    REVOKE ALL ON FUNCTION public.yaap_event_error(uuid, text) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.yaap_fidi_check(uuid, text, date, text) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.yaap_register(uuid, text, text, uuid, text, text, integer, text, text, text, text, integer, text, text, timestamptz) FROM public, anon, authenticated;
    REVOKE ALL ON FUNCTION public.yaap_checkin(uuid, text, timestamptz) FROM public, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.yaap_event_error(uuid, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.yaap_fidi_check(uuid, text, date, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.yaap_register(uuid, text, text, uuid, text, text, integer, text, text, text, text, integer, text, text, timestamptz) TO service_role;
    GRANT EXECUTE ON FUNCTION public.yaap_checkin(uuid, text, timestamptz) TO service_role;
END $$;
