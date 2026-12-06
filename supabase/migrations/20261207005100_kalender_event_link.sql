-- =============================================================
-- 5100: Kaitkan agenda Kalender Kegiatan dengan event
--  - kalender_kegiatan.event_id → events(id), ON DELETE SET NULL (agenda tetap ada bila event dihapus).
--  - Satu event hanya bisa dikaitkan ke satu agenda (indeks unik parsial).
--  - Di /events, event yang sudah punya agenda terbit tidak ditampilkan dua kali di kalender.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.kalender_kegiatan
    ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.events(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS kalender_kegiatan_event_id_key
    ON public.kalender_kegiatan (event_id) WHERE event_id IS NOT NULL;
