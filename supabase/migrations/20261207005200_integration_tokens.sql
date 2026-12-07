-- =============================================================
-- 5200: Token integrasi pihak ketiga (Instagram)
--  - integration_tokens: satu baris per penyedia (mis. 'instagram'); access token TIDAK boleh terbaca publik.
--    RLS aktif tanpa policy → hanya service role (server) yang bisa membaca/menulis.
--  - Token Instagram berlaku 60 hari; diperpanjang otomatis oleh cron /api/cron/instagram.
-- Pengaturan tampilan (aktif, jumlah postingan) disimpan di site_settings key 'instagram' (bukan rahasia).
-- Idempoten: aman dijalankan ulang.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.integration_tokens (
    provider     TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    account_id   TEXT,
    username     TEXT,
    expires_at   TIMESTAMPTZ,
    refreshed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_error   TEXT,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.integration_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.integration_tokens FROM anon, authenticated;
