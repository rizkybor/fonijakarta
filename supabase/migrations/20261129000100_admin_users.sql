-- =============================================================
-- 0100: Tabel admin_users + fungsi is_admin()
-- Dipakai oleh semua policy tulis di tabel konten.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.admin_users (
    user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    role       TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Admin hanya boleh melihat barisnya sendiri (dipakai UI untuk cek "apakah saya admin").
-- Tidak ada policy INSERT/UPDATE/DELETE: penambahan admin dilakukan lewat SQL Editor.
DROP POLICY IF EXISTS "admin_users: lihat diri sendiri" ON public.admin_users;
CREATE POLICY "admin_users: lihat diri sendiri"
ON public.admin_users
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- SECURITY DEFINER agar policy di tabel lain bisa memanggilnya tanpa terbentur RLS admin_users.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM public;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;
