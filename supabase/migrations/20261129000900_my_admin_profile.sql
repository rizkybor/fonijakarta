-- =============================================================
-- 0900: my_admin_profile() — satu panggilan untuk sesi admin
-- Mengembalikan peran, cakupan, nama klub, dan jumlah pengajuan menunggu
-- sesuai cakupan, agar layout admin tidak butuh 3 query terpisah.
-- =============================================================
CREATE OR REPLACE FUNCTION public.my_admin_profile()
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE WHEN a.user_id IS NULL THEN NULL ELSE jsonb_build_object(
        'role', a.role,
        'region', a.region,
        'klub_id', a.klub_id,
        'klub_name', k.name,
        'pending_count', (
            SELECT count(*) FROM public.change_requests cr
            LEFT JOIN public.klub kk ON kk.id = cr.klub_id
            WHERE cr.status = 'pending'
              AND (
                    a.role IN ('superadmin', 'admin')
                 OR (a.role = 'cabang' AND kk.region = a.region)
              )
        )
    ) END
    FROM (SELECT auth.uid() AS uid) u
    LEFT JOIN public.admin_users a ON a.user_id = u.uid
    LEFT JOIN public.klub k ON k.id = a.klub_id;
$$;
REVOKE ALL ON FUNCTION public.my_admin_profile() FROM public;
GRANT EXECUTE ON FUNCTION public.my_admin_profile() TO authenticated;
