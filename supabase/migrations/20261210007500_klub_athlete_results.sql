-- =============================================================================
-- Hasil event seluruh atlet satu klub (untuk ringkasan lencana di halaman Klub)
--  - klub_athlete_results(p_klub_id): satu baris per keikutsertaan atlet klub di event FONI DKI.
--  - Akses per atlet mengikuti can_view_athlete(): Pengurus Provinsi, Pengurus Cabang wilayah klubnya,
--    dan akun klub pemilik atlet. Tabel event_participants sendiri tetap tertutup.
--  - Peringkat & status hasil hanya dikirim bila hasil event sudah diterbitkan
--    (lencana memang hanya dihitung dari hasil terbit).
--  - Pendaftaran yang ditolak tidak ikut.
-- Idempoten: aman dijalankan ulang.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.klub_athlete_results(p_klub_id UUID)
RETURNS TABLE (
    athlete_id UUID, title TEXT, starts_at DATE, status TEXT,
    rank INTEGER, result_status TEXT, results_published BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.athlete_id, e.title, e.starts_at, p.status,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.rank END,
           CASE WHEN e.results_published_at IS NOT NULL THEN p.result_status END,
           e.results_published_at IS NOT NULL
    FROM public.event_participants p
    JOIN public.events e ON e.id = p.event_id
    JOIN public.athletes a ON a.id = p.athlete_id
    WHERE a.klub_id = p_klub_id
      AND p.status <> 'rejected'
      AND public.can_view_athlete(p.athlete_id)
    ORDER BY e.starts_at NULLS LAST, e.title;
$$;
REVOKE ALL ON FUNCTION public.klub_athlete_results(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.klub_athlete_results(uuid) TO authenticated;
