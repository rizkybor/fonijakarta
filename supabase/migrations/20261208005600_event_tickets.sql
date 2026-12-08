-- =============================================================
-- 5600: Tiket peserta event (Fase 2)
--  - Catat kapan & ke email mana tiket (QR kode tiket) terakhir dikirim per peserta.
--  - Kode tiket lama yang dibuat sebelum migrasi ini tetap berlaku (kolom ticket_code dari migrasi 5500).
-- Butuh migrasi 5500. Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS ticket_sent_at TIMESTAMPTZ;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS ticket_sent_to TEXT;
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_ticket_sent_to_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_ticket_sent_to_check
    CHECK (ticket_sent_to IS NULL OR char_length(ticket_sent_to) <= 320);
