-- =============================================================
-- 0200: Policy tulis (INSERT/UPDATE/DELETE) untuk admin
-- Policy SELECT publik yang sudah ada tetap dipertahankan.
-- =============================================================

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['berita', 'events', 'galeripeta', 'klub', 'athletes', 'sdm_tersertifikasi']
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

        EXECUTE format('DROP POLICY IF EXISTS "admin tulis %s" ON public.%I', t, t);
        EXECUTE format($p$
            CREATE POLICY "admin tulis %s"
            ON public.%I
            FOR ALL TO authenticated
            USING (public.is_admin())
            WITH CHECK (public.is_admin())
        $p$, t, t);
    END LOOP;
END $$;
