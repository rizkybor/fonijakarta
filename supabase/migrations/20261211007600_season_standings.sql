-- =============================================================================
-- Klasemen musim (dashboard Pengurus Provinsi & Pengurus Cabang)
--  - season_standings(p_year, p_region): poin musim per atlet (per klub saat mengikuti event)
--    dari event FONI DKI pada tahun p_year yang MEMAKAI SISTEM POIN dan hasilnya SUDAH diterbitkan.
--    Event tanpa sistem poin tidak ikut dihitung sama sekali (tidak menghasilkan poin, juara, maupun podium).
--  - Poin = jumlah points_applied (poin yang benar-benar masuk ke total atlet) dari sistem poin aktif.
--  - Juga menghitung jumlah event, juara 1, dan podium (peringkat 1–3, finis sah) di event berpoin
--    untuk penentu seri.
--  - Akses: Pengurus Provinsi (seluruh DKI / filter p_region) dan Pengurus Cabang (dikunci ke
--    wilayahnya, p_region diabaikan). Peran lain tidak mendapat baris.
--  - Klub = klub yang tercatat pada pendaftaran event (fallback: klub atlet saat ini).
-- Idempoten: aman dijalankan ulang.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.season_standings(p_year INTEGER, p_region TEXT DEFAULT NULL)
RETURNS TABLE (
    athlete_id UUID, athlete_name TEXT, klub_id UUID, klub_name TEXT, region TEXT,
    points INTEGER, events INTEGER, wins INTEGER, podiums INTEGER
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    WITH me AS (SELECT public.is_admin() AS prov, public.my_region() AS reg),
    rows AS (
        SELECT p.athlete_id, COALESCE(p.klub_id, a.klub_id) AS klub_id, p.rank,
               COALESCE(p.result_status, 'ok') AS rs,
               COALESCE((SELECT SUM(GREATEST(0, (v.value)::int))
                         FROM jsonb_each_text(p.points_applied) v
                         JOIN public.point_systems ps ON ps.id::text = v.key AND ps.is_active), 0) AS pts
        FROM public.event_participants p
        JOIN public.events e ON e.id = p.event_id
        JOIN public.athletes a ON a.id = p.athlete_id
        WHERE e.results_published_at IS NOT NULL
          AND cardinality(e.point_system_ids) > 0
          AND e.starts_at >= make_date(p_year, 1, 1) AND e.starts_at < make_date(p_year + 1, 1, 1)
          AND p.status NOT IN ('pending', 'rejected', 'cancelled')
    )
    SELECT r.athlete_id, a.name, k.id, k.name, k.region,
           SUM(r.pts)::int,
           COUNT(*)::int,
           (COUNT(*) FILTER (WHERE r.rank = 1 AND r.rs = 'ok'))::int,
           (COUNT(*) FILTER (WHERE r.rank <= 3 AND r.rs = 'ok'))::int
    FROM rows r
    JOIN public.athletes a ON a.id = r.athlete_id
    JOIN public.klub k ON k.id = r.klub_id
    CROSS JOIN me
    WHERE (me.prov OR me.reg IS NOT NULL)
      AND (COALESCE(me.reg, p_region) IS NULL OR k.region = COALESCE(me.reg, p_region))
    GROUP BY r.athlete_id, a.name, k.id, k.name, k.region;
$$;
REVOKE ALL ON FUNCTION public.season_standings(integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.season_standings(integer, text) TO authenticated;
