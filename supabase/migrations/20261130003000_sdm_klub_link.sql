-- =============================================================
-- 3000: SDM tersertifikasi tertaut ke klub di sistem (opsional)
--  - sdm_tersertifikasi.klub_id → klub (ON DELETE SET NULL). Kolom "club" tetap menyimpan nama klub
--    (diisi otomatis dari klub tertaut, atau teks bebas untuk klub di luar sistem; tidak membuat klub baru).
--  - Isi awal: tautkan SDM lama yang nama klubnya sama persis (tanpa beda huruf besar/kecil) dengan klub di sistem.
--  - Nama klub berubah → kolom club pada SDM tertaut ikut diperbarui.
-- =============================================================
ALTER TABLE public.sdm_tersertifikasi ADD COLUMN IF NOT EXISTS klub_id UUID REFERENCES public.klub (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS sdm_klub_idx ON public.sdm_tersertifikasi (klub_id);

UPDATE public.sdm_tersertifikasi s SET klub_id = k.id
FROM public.klub k
WHERE s.klub_id IS NULL AND lower(trim(s.club)) = lower(trim(k.name))
  AND (SELECT count(*) FROM public.klub k2 WHERE lower(trim(k2.name)) = lower(trim(k.name))) = 1;

-- Sinkronkan nama klub pada SDM tertaut (SECURITY DEFINER: berlaku apa pun hak pengubah klub)
CREATE OR REPLACE FUNCTION public.trg_sync_sdm_club_name()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.name IS DISTINCT FROM OLD.name THEN
        UPDATE public.sdm_tersertifikasi SET club = NEW.name WHERE klub_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_sync_sdm_club_name ON public.klub;
CREATE TRIGGER trg_sync_sdm_club_name AFTER UPDATE OF name ON public.klub FOR EACH ROW EXECUTE FUNCTION public.trg_sync_sdm_club_name();
