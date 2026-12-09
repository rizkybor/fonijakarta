-- =============================================================
-- 6500: Batas dokumen legalitas klub diubah: maks 2 berkas per klub, ≤ 1,5 MB per berkas
--  (1,5 MB sama dengan batas bucket "dokumen", 1572864 byte). Jalankan setelah 6400.
--  Klub yang terlanjur punya > 2 berkas tidak terhapus; hanya unggahan baru yang ditolak.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.klub_legal_docs DROP CONSTRAINT IF EXISTS klub_legal_docs_size_check;
ALTER TABLE public.klub_legal_docs ADD CONSTRAINT klub_legal_docs_size_check CHECK (size > 0 AND size <= 1572864);

CREATE OR REPLACE FUNCTION public.guard_klub_legal_count()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('klub_legal:' || NEW.klub_id::text));
    IF (SELECT count(*) FROM public.klub_legal_docs WHERE klub_id = NEW.klub_id) >= 2 THEN
        RAISE EXCEPTION 'LEGAL_LIMIT: maksimal 2 dokumen legalitas per klub.';
    END IF;
    RETURN NEW;
END;
$$;

COMMENT ON TABLE public.klub_legal_docs IS 'Dokumen legalitas klub (maks 2 berkas, ≤ 1,5 MB; diunggah pengcab/pengprov; klub hanya melihat).';
