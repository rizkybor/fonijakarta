-- =============================================================================
-- Riwayat event FONI DKI per atlet (halaman Detail atlet di SISDAT)
--  - athlete_event_history(p_athlete_id): semua keikutsertaan atlet di event (event_participants)
--    beserta kelas, BIB, kehadiran, dan hasil.
--  - Akses mengikuti can_view_athlete(): Pengurus Provinsi, Pengurus Cabang wilayah klubnya,
--    dan akun klub pemilik atlet. Tabel event_participants sendiri tetap tertutup (RLS peserta.manage).
--  - Peringkat/waktu/status hasil hanya dikirim bila hasil event sudah diterbitkan,
--    kecuali untuk Pengurus Provinsi/Cabang (boleh melihat hasil sementara).
--  - Pendaftaran yang ditolak tidak ikut ditampilkan.
-- Idempoten: aman dijalankan ulang.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.athlete_event_history(p_athlete_id UUID)
RETURNS TABLE (
    participant_id UUID, event_id UUID, title TEXT, starts_at DATE, ends_at DATE, location TEXT, image TEXT,
    class TEXT, bib TEXT, status TEXT, checked_in_at TIMESTAMPTZ,
    rank INTEGER, result_time TEXT, result_status TEXT, points JSONB, cert_code TEXT,
    results_published BOOLEAN, klub_name TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    WITH me AS (SELECT (public.is_admin() OR public.my_region() IS NOT NULL) AS pengurus)
    SELECT p.id, e.id, e.title, e.starts_at, e.ends_at, e.location, e.image,
           p.class, p.bib, p.status, p.checked_in_at,
           CASE WHEN e.results_published_at IS NOT NULL OR me.pengurus THEN p.rank END,
           CASE WHEN e.results_published_at IS NOT NULL OR me.pengurus THEN p.result_time END,
           CASE WHEN e.results_published_at IS NOT NULL OR me.pengurus THEN p.result_status END,
           CASE WHEN e.results_published_at IS NOT NULL OR me.pengurus THEN p.points ELSE '{}'::jsonb END,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.cert_code END,
           e.results_published_at IS NOT NULL,
           k.name
    FROM public.event_participants p
    JOIN public.events e ON e.id = p.event_id
    LEFT JOIN public.klub k ON k.id = p.klub_id
    CROSS JOIN me
    WHERE p.athlete_id = p_athlete_id
      AND p.status <> 'rejected'
      AND public.can_view_athlete(p_athlete_id)
    ORDER BY e.starts_at DESC NULLS LAST, e.title;
$$;
REVOKE ALL ON FUNCTION public.athlete_event_history(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.athlete_event_history(uuid) TO authenticated;
