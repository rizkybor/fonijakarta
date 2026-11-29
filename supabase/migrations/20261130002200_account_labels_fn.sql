-- =============================================================
-- 2200: account_labels sebagai fungsi, bukan view
--  Supabase Advisor: view public.account_labels membaca auth.users dengan hak pembuat (SECURITY DEFINER view).
--  Diganti fungsi SECURITY DEFINER yang hanya mengembalikan label untuk id yang diminta,
--  terbatas pada akun admin, dan hanya bisa dipanggil akun yang login.
-- =============================================================
DROP VIEW IF EXISTS public.account_labels;

CREATE OR REPLACE FUNCTION public.account_labels(p_ids UUID[])
RETURNS TABLE (user_id UUID, email TEXT, role TEXT, region TEXT, klub_name TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT a.user_id, u.email::TEXT, a.role, a.region, k.name
    FROM public.admin_users a
    JOIN auth.users u ON u.id = a.user_id
    LEFT JOIN public.klub k ON k.id = a.klub_id
    WHERE auth.uid() IS NOT NULL AND a.user_id = ANY (p_ids)
    LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.account_labels(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.account_labels(uuid[]) TO authenticated;

-- Pastikan view rekap memakai hak pemanggil (PG15+); kolom pribadinya sudah dimasker can_view_athlete()
DO $$ BEGIN
  EXECUTE 'ALTER VIEW public.athlete_recap SET (security_invoker = true)';
EXCEPTION WHEN OTHERS THEN NULL; END $$;
