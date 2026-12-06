-- =============================================================
-- 5000: Pengaturan tampil di Kalender per event
--  - events.show_in_calendar: true (bawaan) = event ikut tampil di Kalender Kegiatan halaman /events;
--    false = event tetap tampil di daftar event, tetapi tidak dimasukkan ke kalender.
-- Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS show_in_calendar BOOLEAN NOT NULL DEFAULT true;
