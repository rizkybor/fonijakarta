-- Fase 4 · hak akses fitur event baru untuk Pengurus Cabang & Klub (bisa diaktifkan/nonaktifkan Pengurus Provinsi
-- di menu Peran & hak). Butuh migrasi 5800, 5900, 6000. Idempoten: aman dijalankan ulang.
--
--  events.register : klub mendaftarkan atlet ke event (menu Daftar event) + melihat hasil & unduh sertifikat atletnya.
--  events.results  : penyelenggara cabang/klub mengisi hasil, menerbitkan hasil, dan mengunduh sertifikat event sendiri.
--
-- Bawaan: SEMUA fitur event baru hanya aktif untuk Pengurus Provinsi (superadmin/admin). Untuk Pengurus Cabang & Klub
-- dimulai nonaktif dan dinyalakan Pengprov di Peran & hak bila sudah siap:
--   cabang: events.own, events.review, events.results, peserta.manage, registrasi.checkin
--   klub  : events.own, events.results, events.register
-- Penyetelan ini hanya diterapkan SEKALI (penanda di migration_markers), sehingga menjalankan ulang file ini tidak
-- menimpa pengaturan yang sudah diubah Pengprov.

-- 1) Penanda migrasi sekali jalan (privat: RLS aktif tanpa policy, hanya pemilik database/service role).
CREATE TABLE IF NOT EXISTS public.migration_markers (
    key        TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.migration_markers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.migration_markers FROM anon, authenticated;

-- 2) Seed hak baru (nonaktif untuk semua peran yang bisa diatur; superadmin selalu punya semua hak).
INSERT INTO public.role_permissions (role, key, allowed)
SELECT r.role, k.key, false
FROM (VALUES ('admin'), ('humas'), ('bendahara'), ('cabang'), ('klub')) r(role)
CROSS JOIN (VALUES ('events.register'), ('events.results')) k(key)
ON CONFLICT (role, key) DO NOTHING;

-- 3) Bawaan fitur event untuk Cabang & Klub: nonaktif (sekali saja). Pengurus Provinsi (admin) tidak diubah.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.migration_markers WHERE key = '6100_event_feature_defaults') THEN
        INSERT INTO public.role_permissions (role, key, allowed)
        SELECT v.role, v.key, false
        FROM (VALUES ('cabang', 'events.own'), ('cabang', 'events.review'), ('cabang', 'events.results'),
                     ('cabang', 'peserta.manage'), ('cabang', 'registrasi.checkin'),
                     ('klub', 'events.own'), ('klub', 'events.results'), ('klub', 'events.register')) v(role, key)
        ON CONFLICT (role, key) DO UPDATE SET allowed = false;
        INSERT INTO public.migration_markers (key) VALUES ('6100_event_feature_defaults');
    END IF;
END $$;

-- 4) set_permission: tolak kombinasi yang tidak berlaku.
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.is_superadmin() OR (public.current_admin_role() IN ('admin', 'humas', 'bendahara') AND public.has_permission('peran.manage'))) THEN
        RAISE EXCEPTION 'Tidak berwenang mengubah hak akses';
    END IF;
    IF p_role NOT IN ('admin', 'humas', 'bendahara', 'cabang', 'klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    IF p_key IN ('akun.manage', 'peran.manage') AND NOT public.is_superadmin() THEN
        RAISE EXCEPTION 'Hak kelola akun dan peran hanya bisa diubah superadmin';
    END IF;
    IF p_allowed AND (
        (p_key = 'peran.manage' AND p_role IN ('cabang', 'klub'))
        OR (p_key IN ('akun.manage', 'peserta.manage', 'registrasi.checkin', 'events.review') AND p_role = 'klub')
        OR (p_key IN ('events.own', 'events.results') AND p_role NOT IN ('cabang', 'klub'))
        OR (p_key = 'events.register' AND p_role <> 'klub')
    ) THEN
        RAISE EXCEPTION 'Hak ini tidak berlaku untuk peran tersebut';
    END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;

-- 5) Hasil & sertifikat: penyelenggara butuh events.results (selain memiliki event).
CREATE OR REPLACE FUNCTION public.can_manage_results(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (COALESCE(public.current_admin_role(), '') IN ('superadmin', 'admin')
            AND (public.has_permission('peserta.manage') OR public.has_permission('events.manage')))
        OR (public.owns_event(p_event_id) AND public.has_permission('events.results'));
$$;

-- 6) Pendaftaran oleh klub: butuh events.register (isi fungsi lain sama dengan migrasi 5900/6000).
CREATE OR REPLACE FUNCTION public.klub_register(p_event_id UUID, p_items JSONB, p_proof TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_klub UUID := public.my_klub_id(); k RECORD; e RECORD; it JSONB; a RECORD; v_err TEXT; v_n INTEGER := 0; v_rows INTEGER;
    v_class TEXT; v_birth DATE; v_phone TEXT;
BEGIN
    IF COALESCE(public.current_admin_role(), '') <> 'klub' OR v_klub IS NULL THEN RAISE EXCEPTION 'Hanya akun Pengurus Klub yang bisa mendaftarkan atlet'; END IF;
    IF NOT public.has_permission('events.register') THEN RAISE EXCEPTION 'Fitur Daftar event sedang dinonaktifkan untuk akun klub oleh Pengurus Provinsi'; END IF;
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

CREATE OR REPLACE FUNCTION public.klub_cancel_registration(p_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status TEXT;
BEGIN
    IF NOT public.has_permission('events.register') THEN RAISE EXCEPTION 'Fitur Daftar event sedang dinonaktifkan untuk akun klub oleh Pengurus Provinsi'; END IF;
    SELECT ep.status INTO v_status FROM public.event_participants ep
     WHERE ep.id = p_id AND COALESCE(public.current_admin_role(), '') = 'klub' AND ep.klub_id = public.my_klub_id() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pendaftaran tidak ditemukan'; END IF;
    IF v_status NOT IN ('pending', 'rejected') THEN RAISE EXCEPTION 'Pendaftaran sudah dikonfirmasi panitia; hubungi panitia untuk membatalkan'; END IF;
    DELETE FROM public.event_participants WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.klub_attach_proof(p_event_id UUID, p_ids UUID[], p_proof TEXT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_n INTEGER;
BEGIN
    IF COALESCE(public.current_admin_role(), '') <> 'klub' THEN RAISE EXCEPTION 'Tidak berwenang'; END IF;
    IF NOT public.has_permission('events.register') THEN RAISE EXCEPTION 'Fitur Daftar event sedang dinonaktifkan untuk akun klub oleh Pengurus Provinsi'; END IF;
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

CREATE OR REPLACE FUNCTION public.klub_registrations(p_event_id UUID DEFAULT NULL)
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
    WHERE COALESCE(public.current_admin_role(), '') = 'klub' AND p.klub_id = public.my_klub_id() AND public.has_permission('events.register')
      AND (p_event_id IS NULL OR p.event_id = p_event_id)
    ORDER BY p.created_at DESC, p.name;
$$;

-- 7) Hak eksekusi (tetap seperti sebelumnya).
DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['set_permission(text,text,boolean)', 'can_manage_results(uuid)', 'klub_register(uuid,jsonb,text,text)',
                             'klub_cancel_registration(uuid)', 'klub_attach_proof(uuid,uuid[],text)', 'klub_registrations(uuid)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
