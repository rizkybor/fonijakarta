-- =============================================================
-- 6200: Lindungi atlet yang sudah punya riwayat dari penghapusan
--  Nomor FiDi permanen dan tidak pernah dipakai ulang. Menghapus atlet berarti nomornya hangus,
--  kartu yang beredar jadi "tidak ditemukan", dan riwayat event/delegasi terputus atau ikut terhapus.
--  Aturan: atlet yang pernah tercatat sebagai peserta event atau anggota delegasi TIDAK bisa dihapus;
--  gunakan status Nonaktif. Atlet tanpa riwayat (salah input, data ganda) tetap boleh dihapus.
--  Dijaga lewat trigger BEFORE DELETE agar berlaku untuk semua jalur: hapus langsung, persetujuan
--  pengajuan klub (review_change_request), dan hapus klub (ON DELETE CASCADE ke athletes).
--  Idempoten: aman dijalankan ulang.
-- =============================================================

CREATE OR REPLACE FUNCTION public.athlete_has_history(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.event_participants WHERE athlete_id = p_id)
        OR EXISTS (SELECT 1 FROM public.delegation_athletes WHERE athlete_id = p_id);
$$;
REVOKE ALL ON FUNCTION public.athlete_has_history(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.athlete_has_history(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_athlete_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF public.athlete_has_history(OLD.id) THEN
        RAISE EXCEPTION 'ATHLETE_HAS_HISTORY: % (%) sudah punya riwayat event atau delegasi', OLD.name, coalesce(OLD.member_no, '-')
            USING ERRCODE = 'P0001',
                  HINT = 'Ubah status atlet menjadi Nonaktif agar nomor FiDi dan riwayatnya tetap tersimpan.';
    END IF;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_athlete_delete ON public.athletes;
CREATE TRIGGER trg_guard_athlete_delete BEFORE DELETE ON public.athletes
    FOR EACH ROW EXECUTE FUNCTION public.guard_athlete_delete();
