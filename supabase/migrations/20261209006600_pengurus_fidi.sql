-- =============================================================
-- 6600: FiDi khusus pengurus FONI DKI Jakarta
--  - pengurus.member_no: nomor FiDi pengurus, format TERPISAH dari atlet/tenaga ahli:
--    DKI-<nomor urut 3 digit>, mis. DKI-007 (urutan sendiri, tidak memakai member_counters)
--  - TIDAK berlaku untuk kelompok Pelindung, Pembina, dan Penasehat (tidak diberi nomor)
--  - Nomor diberikan otomatis saat disimpan, tidak berubah, dan tidak dipakai ulang
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.pengurus ADD COLUMN IF NOT EXISTS member_no TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS pengurus_member_no_key ON public.pengurus (member_no) WHERE member_no IS NOT NULL;
COMMENT ON COLUMN public.pengurus.member_no IS 'Nomor FiDi pengurus (DKI-xxx); kosong untuk Pelindung, Pembina, Penasehat.';

CREATE SEQUENCE IF NOT EXISTS public.pengurus_fidi_seq;

-- Kelompok yang berhak FiDi pengurus (bukan Pelindung / Pembina / Penasehat; "Pembinaan" tetap berhak)
CREATE OR REPLACE FUNCTION public.pengurus_fidi_eligible(p_level TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
    SELECT coalesce(p_level, '') !~* '\m(pelindung|pembina|penasehat|penasihat)\M';
$$;

CREATE OR REPLACE FUNCTION public.set_pengurus_member_no()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.member_no IS NULL AND public.pengurus_fidi_eligible(NEW.level) THEN
        NEW.member_no := 'DKI-' || lpad(nextval('public.pengurus_fidi_seq')::TEXT, 3, '0');
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_set_pengurus_member_no ON public.pengurus;
CREATE TRIGGER trg_set_pengurus_member_no BEFORE INSERT OR UPDATE OF level ON public.pengurus
    FOR EACH ROW EXECUTE FUNCTION public.set_pengurus_member_no();

-- Beri nomor pengurus yang sudah ada (urut tampil)
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT id FROM public.pengurus
           WHERE member_no IS NULL AND public.pengurus_fidi_eligible(level)
           ORDER BY sort_order, name, id LOOP
    UPDATE public.pengurus SET member_no = 'DKI-' || lpad(nextval('public.pengurus_fidi_seq')::TEXT, 3, '0') WHERE id = r.id;
  END LOOP;
END $$;
