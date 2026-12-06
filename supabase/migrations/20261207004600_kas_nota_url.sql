-- =============================================================
-- 4600: Tautan nota/bukti di buku kas
--  kas_transactions.nota_url: tautan asli di kolom "Link Nota / Bukti" spreadsheet (hyperlink atau chip berkas Drive).
--  Sinkron sebelumnya hanya menyalin teks sel sehingga tautannya hilang; kolom ini menyimpan dan menulis ulang tautannya.
-- Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.kas_transactions ADD COLUMN IF NOT EXISTS nota_url TEXT;
