-- =============================================================
-- 8100: Register sertifikat (isi dibekukan saat terbit) + log unduhan
--  - certificate_registry: satu baris per kode sertifikat yang pernah terbit. Isi (nama, asal, kelas,
--    peringkat, waktu, jenis) dibekukan saat Terbitkan hasil. PDF & halaman verifikasi memakai isi ini,
--    sehingga sertifikat yang sudah dicetak selalu cocok dengan halaman verifikasi.
--  - Terbit ulang setelah koreksi:
--      data peserta berubah       → kode lama DICABUT ("Diganti karena koreksi data hasil"), kode baru terbit
--      peserta tidak lagi berhak  → kode lama DICABUT
--      tidak berubah              → kode tetap
--    Kode yang dicabut tidak pernah dihapus; halaman verifikasi menampilkan status & penggantinya.
--  - certificate_downloads: log siapa mengunduh sertifikat apa & kapan (RPC log_certificate_download).
--  - certificate_public: kini membaca register (status sah / dicabut / hasil sedang ditinjau).
--  - Isi awal: semua kode yang sudah ada dimasukkan ke register (tidak ada kode yang berubah).
--  Butuh migrasi 6000 & 8000. Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Tabel
CREATE TABLE IF NOT EXISTS public.certificate_registry (
    code            TEXT PRIMARY KEY,
    event_id        UUID REFERENCES public.events(id) ON DELETE SET NULL,
    participant_id  UUID REFERENCES public.event_participants(id) ON DELETE SET NULL,
    kind            TEXT NOT NULL CHECK (kind IN ('winner', 'participant')),
    name            TEXT NOT NULL,
    origin          TEXT,
    class           TEXT,
    rank            INTEGER,
    result_time     TEXT,
    event_title     TEXT NOT NULL,          -- salinan saat terbit (tetap ada bila event dihapus)
    event_date      TEXT,
    event_location  TEXT,
    status          TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
    revoked_at      TIMESTAMPTZ,
    revoked_reason  TEXT,
    replaced_by     TEXT,
    issued_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    issued_by       UUID,
    issued_by_email TEXT
);
CREATE INDEX IF NOT EXISTS certificate_registry_event_idx ON public.certificate_registry (event_id);
CREATE INDEX IF NOT EXISTS certificate_registry_participant_idx ON public.certificate_registry (participant_id);
CREATE INDEX IF NOT EXISTS certificate_registry_issued_idx ON public.certificate_registry (issued_at DESC);

CREATE TABLE IF NOT EXISTS public.certificate_downloads (
    id         BIGSERIAL PRIMARY KEY,
    event_id   UUID REFERENCES public.events(id) ON DELETE SET NULL,
    codes      TEXT[] NOT NULL,
    via        TEXT NOT NULL DEFAULT 'pengelola' CHECK (via IN ('pengelola', 'klub')),
    user_id    UUID,
    email      TEXT,
    role       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS certificate_downloads_created_idx ON public.certificate_downloads (created_at DESC);
CREATE INDEX IF NOT EXISTS certificate_downloads_codes_idx ON public.certificate_downloads USING gin (codes);

-- 2) RLS: baca = Pengprov atau pengelola hasil event; tulis hanya lewat fungsi SECURITY DEFINER.
ALTER TABLE public.certificate_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_downloads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS certificate_registry_read ON public.certificate_registry;
CREATE POLICY certificate_registry_read ON public.certificate_registry FOR SELECT TO authenticated
    USING (COALESCE(public.current_admin_role(), '') IN ('superadmin', 'admin') OR (event_id IS NOT NULL AND public.can_manage_results(event_id)));
DROP POLICY IF EXISTS certificate_downloads_read ON public.certificate_downloads;
CREATE POLICY certificate_downloads_read ON public.certificate_downloads FOR SELECT TO authenticated
    USING (COALESCE(public.current_admin_role(), '') IN ('superadmin', 'admin'));
REVOKE INSERT, UPDATE, DELETE ON public.certificate_registry FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.certificate_downloads FROM anon, authenticated;
GRANT SELECT ON public.certificate_registry, public.certificate_downloads TO authenticated;

-- 3) Label asal peserta (sama dengan originLabel di aplikasi).
CREATE OR REPLACE FUNCTION public._cert_origin(p_klub TEXT, p_type TEXT, p_name TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(NULLIF(p_klub, ''), CASE
        WHEN p_type = 'perorangan' THEN CASE WHEN COALESCE(p_name, '') <> '' THEN 'Perorangan · ' || p_name ELSE 'Perorangan / Umum' END
        ELSE COALESCE(NULLIF(p_name, ''), CASE p_type WHEN 'klub' THEN 'Klub FONI' WHEN 'sekolah' THEN 'Sekolah / Kampus / Sispala'
            WHEN 'instansi' THEN 'Instansi' WHEN 'komunitas' THEN 'Komunitas' ELSE '–' END)
    END);
$$;

-- 4) Sinkronkan register dengan kode sertifikat peserta (dipanggil dari publish_event_results).
CREATE OR REPLACE FUNCTION public._sync_certificate_registry(p_event_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; r RECORD; reg RECORD; v_code TEXT; v_uid UUID := auth.uid(); v_email TEXT;
BEGIN
    SELECT ev.title, ev.date, ev.location, ev.certificate_mode, ev.certificate_top INTO e FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RETURN; END IF;
    IF v_uid IS NOT NULL THEN SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_uid; END IF;

    -- Kode yang tidak lagi dimiliki peserta mana pun → dicabut.
    UPDATE public.certificate_registry cr
       SET status = 'revoked', revoked_at = now(), revoked_reason = 'Ditarik: peserta tidak lagi memenuhi syarat sertifikat'
     WHERE cr.event_id = p_event_id AND cr.status = 'valid'
       AND NOT EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.cert_code = cr.code AND ep.event_id = p_event_id);

    FOR r IN
        SELECT ep.id, ep.cert_code, ep.name, public._cert_origin(k.name, ep.origin_type, ep.origin_name) AS origin, ep.class,
               CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.rank END AS rank,
               CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.result_time END AS rtime,
               CASE WHEN e.certificate_mode IN ('winners', 'attendees') AND COALESCE(ep.result_status, 'ok') = 'ok'
                         AND ep.rank IS NOT NULL AND ep.rank <= e.certificate_top THEN 'winner' ELSE 'participant' END AS kind
        FROM public.event_participants ep
        LEFT JOIN public.klub k ON k.id = ep.klub_id
        WHERE ep.event_id = p_event_id AND ep.cert_code IS NOT NULL
    LOOP
        SELECT * INTO reg FROM public.certificate_registry WHERE code = r.cert_code;
        IF NOT FOUND THEN
            INSERT INTO public.certificate_registry (code, event_id, participant_id, kind, name, origin, class, rank, result_time,
                event_title, event_date, event_location, issued_by, issued_by_email)
            VALUES (r.cert_code, p_event_id, r.id, r.kind, r.name, r.origin, r.class, r.rank, r.rtime, e.title, e.date, e.location, v_uid, v_email);
        ELSIF reg.status = 'valid' AND reg.participant_id IS NOT DISTINCT FROM r.id
              AND (reg.kind, reg.name, reg.origin, reg.class, reg.rank, reg.result_time)
                  IS NOT DISTINCT FROM (r.kind, r.name, r.origin, r.class, r.rank, r.rtime) THEN
            NULL; -- isi tidak berubah: kode tetap berlaku
        ELSE
            -- Isi berubah (atau kode bentrok dengan kode lama): cabut yang lama, terbitkan kode baru.
            LOOP
                v_code := 'S' || upper(substr(md5(gen_random_uuid()::text), 1, 9));
                EXIT WHEN NOT EXISTS (SELECT 1 FROM public.certificate_registry WHERE code = v_code)
                      AND NOT EXISTS (SELECT 1 FROM public.event_participants WHERE cert_code = v_code);
            END LOOP;
            IF reg.participant_id IS NOT DISTINCT FROM r.id THEN
                UPDATE public.certificate_registry
                   SET status = 'revoked', revoked_at = COALESCE(revoked_at, now()),
                       revoked_reason = COALESCE(revoked_reason, 'Diganti karena koreksi data hasil'), replaced_by = v_code
                 WHERE code = reg.code;
            END IF;
            UPDATE public.event_participants SET cert_code = v_code WHERE id = r.id;
            INSERT INTO public.certificate_registry (code, event_id, participant_id, kind, name, origin, class, rank, result_time,
                event_title, event_date, event_location, issued_by, issued_by_email)
            VALUES (v_code, p_event_id, r.id, r.kind, r.name, r.origin, r.class, r.rank, r.rtime, e.title, e.date, e.location, v_uid, v_email);
        END IF;
    END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public._sync_certificate_registry(uuid) FROM public, anon, authenticated;

-- 5) Terbitkan hasil: sama dengan migrasi 8000 + sinkron register.
CREATE OR REPLACE FUNCTION public.publish_event_results(p_event_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_certs INTEGER;
BEGIN
    IF NOT public.can_manage_results(p_event_id) THEN RAISE EXCEPTION 'Anda tidak berwenang menerbitkan hasil event ini'; END IF;
    SELECT ev.title, ev.certificate_mode, ev.certificate_top, ev.approval_status, ev.results_published_at INTO e FROM public.events ev WHERE ev.id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF e.approval_status <> 'approved' THEN RAISE EXCEPTION 'Event belum disetujui'; END IF;
    PERFORM set_config('app.results', '1', true);
    -- Sertifikat: semua peserta Hadir (attendees / participants) atau hanya juara 1..N dengan hasil sah (winners).
    UPDATE public.event_participants ep SET cert_code = CASE
        WHEN e.certificate_mode IN ('attendees', 'participants') AND ep.status = 'checked_in'
          OR e.certificate_mode = 'winners' AND ep.status = 'checked_in' AND ep.rank <= e.certificate_top AND COALESCE(ep.result_status, 'ok') = 'ok'
        THEN COALESCE(ep.cert_code, 'S' || upper(substr(md5(gen_random_uuid()::text), 1, 9)))
        ELSE NULL END
    WHERE ep.event_id = p_event_id;
    PERFORM public._sync_certificate_registry(p_event_id);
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

-- 6) Log unduhan (dipanggil server setelah PDF dibuat). Hanya kode yang memang milik event tersebut yang dicatat.
CREATE OR REPLACE FUNCTION public.log_certificate_download(p_event_id UUID, p_codes TEXT[], p_via TEXT DEFAULT 'pengelola')
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_codes TEXT[]; v_email TEXT;
BEGIN
    IF auth.uid() IS NULL OR public.current_admin_role() IS NULL THEN RETURN; END IF;
    SELECT array_agg(cr.code ORDER BY cr.code) INTO v_codes FROM public.certificate_registry cr
     WHERE cr.event_id = p_event_id AND cr.code = ANY ((COALESCE(p_codes, '{}'::text[]))[1:1000]);
    IF v_codes IS NULL THEN RETURN; END IF;
    SELECT u.email INTO v_email FROM auth.users u WHERE u.id = auth.uid();
    INSERT INTO public.certificate_downloads (event_id, codes, via, user_id, email, role)
    VALUES (p_event_id, v_codes, CASE WHEN p_via = 'klub' THEN 'klub' ELSE 'pengelola' END, auth.uid(), v_email, public.current_admin_role());
END;
$$;
REVOKE ALL ON FUNCTION public.log_certificate_download(uuid, text[], text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.log_certificate_download(uuid, text[], text) TO authenticated;

-- 7) Verifikasi publik dari register.
DROP FUNCTION IF EXISTS public.certificate_public(text);
CREATE FUNCTION public.certificate_public(p_code TEXT)
RETURNS TABLE (code TEXT, name TEXT, origin TEXT, class TEXT, rank INTEGER, result_time TEXT, kind TEXT,
               status TEXT, revoked_at TIMESTAMPTZ, revoked_reason TEXT, replaced_by TEXT, issued_at TIMESTAMPTZ,
               event_id UUID, event_title TEXT, event_date TEXT, event_location TEXT, published BOOLEAN, cert_texts JSONB)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT cr.code, cr.name, cr.origin, cr.class, cr.rank, cr.result_time, cr.kind,
           cr.status, cr.revoked_at, cr.revoked_reason, cr.replaced_by, cr.issued_at,
           e.id, COALESCE(e.title, cr.event_title), COALESCE(e.date, cr.event_date), COALESCE(e.location, cr.event_location),
           (e.id IS NOT NULL AND e.results_published_at IS NOT NULL), COALESCE(e.cert_texts, '{}'::jsonb)
    FROM public.certificate_registry cr
    LEFT JOIN public.events e ON e.id = cr.event_id
    WHERE cr.code = upper(btrim(p_code)) AND (e.id IS NULL OR e.approval_status = 'approved');
$$;
REVOKE ALL ON FUNCTION public.certificate_public(text) FROM public;
GRANT EXECUTE ON FUNCTION public.certificate_public(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_event_results(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.publish_event_results(uuid) TO authenticated;

-- 8) Isi awal: kode yang sudah ada masuk register apa adanya (kode tidak berubah).
INSERT INTO public.certificate_registry (code, event_id, participant_id, kind, name, origin, class, rank, result_time,
    event_title, event_date, event_location, issued_at)
SELECT ep.cert_code, ep.event_id, ep.id,
       CASE WHEN e.certificate_mode IN ('winners', 'attendees') AND COALESCE(ep.result_status, 'ok') = 'ok'
                 AND ep.rank IS NOT NULL AND ep.rank <= e.certificate_top THEN 'winner' ELSE 'participant' END,
       ep.name, public._cert_origin(k.name, ep.origin_type, ep.origin_name), ep.class,
       CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.rank END,
       CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.result_time END,
       e.title, e.date, e.location, COALESCE(e.results_published_at, ep.updated_at, now())
FROM public.event_participants ep
JOIN public.events e ON e.id = ep.event_id
LEFT JOIN public.klub k ON k.id = ep.klub_id
WHERE ep.cert_code IS NOT NULL
ON CONFLICT (code) DO NOTHING;
