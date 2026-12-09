-- =============================================================
-- 6800: Nomor FiDi pengurus mengikuti kolom "Urutan" (sort_order)
--  - member_no = 'DKI-' || Urutan (min. 3 digit), mis. Urutan 101 -> DKI-101, Urutan 7 -> DKI-007.
--  - Dihitung ulang otomatis saat Urutan atau kelompok diubah (menggantikan nomor otomatis dari 6600).
--  - Tetap tidak berlaku untuk Pelindung, Pembina, Penasehat; Urutan 0 = belum diberi nomor.
--  - Nomor harus unik: dua pengurus yang berhak FiDi tidak boleh memakai Urutan yang sama
--    (data lama yang bentrok: hanya yang pertama menurut nama yang diberi nomor; lihat NOTICE).
--  Idempoten: aman dijalankan ulang.
-- =============================================================
CREATE OR REPLACE FUNCTION public.pengurus_fidi_no(p_level TEXT, p_order INT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN public.pengurus_fidi_eligible(p_level) AND coalesce(p_order, 0) > 0
                THEN 'DKI-' || lpad(p_order::TEXT, 3, '0') END;
$$;

CREATE OR REPLACE FUNCTION public.set_pengurus_member_no()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    NEW.member_no := public.pengurus_fidi_no(NEW.level, NEW.sort_order);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_pengurus_member_no ON public.pengurus;
CREATE TRIGGER trg_set_pengurus_member_no BEFORE INSERT OR UPDATE OF level, sort_order ON public.pengurus
    FOR EACH ROW EXECUTE FUNCTION public.set_pengurus_member_no();

-- Hitung ulang semua nomor (indeks unik dilepas sementara).
DROP INDEX IF EXISTS public.pengurus_member_no_key;
UPDATE public.pengurus SET member_no = public.pengurus_fidi_no(level, sort_order)
 WHERE member_no IS DISTINCT FROM public.pengurus_fidi_no(level, sort_order);

DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT id, name, member_no FROM (
             SELECT id, name, member_no, row_number() OVER (PARTITION BY member_no ORDER BY name, id) AS rn
               FROM public.pengurus WHERE member_no IS NOT NULL) d
           WHERE d.rn > 1 LOOP
    RAISE NOTICE 'Urutan bentrok: % (%) belum diberi nomor FiDi; ubah Urutan-nya.', r.name, r.member_no;
    UPDATE public.pengurus SET member_no = NULL WHERE id = r.id; -- trigger hanya untuk level/sort_order

  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS pengurus_member_no_key ON public.pengurus (member_no) WHERE member_no IS NOT NULL;
COMMENT ON COLUMN public.pengurus.member_no IS 'Nomor FiDi pengurus: DKI-<Urutan>; kosong untuk Pelindung, Pembina, Penasehat atau Urutan 0.';
