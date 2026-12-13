-- =============================================================
-- 8000: Sertifikat Juara & Sertifikat Peserta (masing-masing bisa diaktifkan) + teks yang bisa diubah
--  - events.certificate_mode tetap satu kolom (kompatibel dengan data lama):
--      none         = tanpa sertifikat
--      winners      = hanya Sertifikat Juara (peringkat 1..certificate_top per kelas, hasil OK, sudah Hadir)
--      participants = hanya Sertifikat Peserta (semua peserta Hadir; tanpa sebutan juara)   ← BARU
--      attendees    = keduanya: juara mendapat Sertifikat Juara, peserta Hadir lain Sertifikat Peserta
--  - events.cert_texts JSONB: teks sertifikat yang bisa diubah panitia, mis.
--      {"winner": {"heading": "SERTIFIKAT PENGHARGAAN", "label": "Terbaik", "sentence": "atas prestasinya meraih"},
--       "participant": {"heading": "SERTIFIKAT KEIKUTSERTAAN", "label": "Peserta", "sentence": "atas partisipasinya sebagai"}}
--    Kunci yang kosong memakai teks bawaan.
--  - events.cert_default_signer / events.cert_stamp: pakai tanda tangan Ketua Umum & stempel FONI DKI dari
--    Pengaturan sertifikat (site_settings key 'sertifikat'; berkas di bucket privat dokumen/ttd/). Hanya Pengprov yang mengatur.
--  - publish_event_results: mode participants ikut membuat kode sertifikat.
--  - certificate_public: ikut mengembalikan cert_texts (tipe kembalian berubah → DROP dulu, hak akses diberikan ulang).
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_certificate_mode_check;
ALTER TABLE public.events ADD CONSTRAINT events_certificate_mode_check CHECK (certificate_mode IN ('none', 'attendees', 'winners', 'participants'));

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cert_texts JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_cert_texts_check;
ALTER TABLE public.events ADD CONSTRAINT events_cert_texts_check CHECK (jsonb_typeof(cert_texts) = 'object' AND pg_column_size(cert_texts) <= 4000);

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cert_default_signer BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cert_stamp BOOLEAN NOT NULL DEFAULT FALSE;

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

DROP FUNCTION IF EXISTS public.certificate_public(text);
CREATE FUNCTION public.certificate_public(p_code TEXT)
RETURNS TABLE (code TEXT, name TEXT, origin TEXT, class TEXT, rank INTEGER, result_time TEXT, certificate_mode TEXT, certificate_top INTEGER,
               event_id UUID, event_title TEXT, event_date TEXT, event_location TEXT, published_at TIMESTAMPTZ, cert_texts JSONB)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT ep.cert_code, ep.name, COALESCE(k.name, ep.origin_name), ep.class,
           CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.rank END,
           CASE WHEN COALESCE(ep.result_status, 'ok') = 'ok' THEN ep.result_time END, e.certificate_mode, e.certificate_top,
           e.id, e.title, e.date, e.location, e.results_published_at, e.cert_texts
    FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    LEFT JOIN public.klub k ON k.id = ep.klub_id
    WHERE ep.cert_code = upper(btrim(p_code)) AND e.results_published_at IS NOT NULL AND e.approval_status = 'approved';
$$;

REVOKE ALL ON FUNCTION public.publish_event_results(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.publish_event_results(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.certificate_public(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
