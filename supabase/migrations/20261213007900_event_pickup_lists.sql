-- =============================================================
-- 7900: Daftar pengambilan Racepack / Konsumsi per event
--  - events.pickup_racepack / events.pickup_konsumsi: bila aktif, menu Ekspor di halaman peserta
--    menampilkan "Daftar Pengambilan Racepack/Konsumsi (PDF)" (peserta Hadir + kolom paraf).
--  - Bawaan nonaktif; diatur panitia di form event.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS pickup_racepack BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS pickup_konsumsi BOOLEAN NOT NULL DEFAULT FALSE;

NOTIFY pgrst, 'reload schema';
