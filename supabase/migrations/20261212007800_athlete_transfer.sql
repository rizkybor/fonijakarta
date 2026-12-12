-- Pindah klub atlet (mutasi). Boleh: Pengurus Provinsi (hak klub.manage, tanpa batas wilayah) dan
-- Pengurus Cabang (hak klub.manage) bila klub asal DAN klub tujuan ada di wilayahnya. Akun klub tidak boleh.
-- Nomor FiDi tidak berubah (kode wilayah di nomor tetap seperti saat terdaftar); riwayat event/delegasi tetap melekat pada atlet. Riwayat mutasi dicatat di athlete_transfers.
-- Idempoten.

CREATE TABLE IF NOT EXISTS public.athlete_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    athlete_id UUID NOT NULL REFERENCES public.athletes (id) ON DELETE CASCADE,
    from_klub_id UUID REFERENCES public.klub (id) ON DELETE SET NULL,
    to_klub_id UUID REFERENCES public.klub (id) ON DELETE SET NULL,
    from_klub_name TEXT NOT NULL,
    to_klub_name TEXT NOT NULL,
    note TEXT,
    moved_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    moved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS athlete_transfers_athlete_idx ON public.athlete_transfers (athlete_id, moved_at DESC);

ALTER TABLE public.athlete_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "atr: baca" ON public.athlete_transfers;
CREATE POLICY "atr: baca" ON public.athlete_transfers FOR SELECT TO authenticated
    USING (public.can_view_athlete(athlete_id));
-- Tidak ada policy tulis: hanya lewat fungsi transfer_athlete().
REVOKE ALL ON public.athlete_transfers FROM anon;
GRANT SELECT ON public.athlete_transfers TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_athlete(p_athlete_id UUID, p_to_klub_id UUID, p_note TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_role TEXT := COALESCE(public.current_admin_role(), '');
    v_region TEXT := public.my_region();
    a RECORD; v_from RECORD; v_to RECORD;
BEGIN
    IF v_role = 'klub' OR NOT public.has_permission('klub.manage') THEN
        RAISE EXCEPTION 'Tidak berwenang memindahkan atlet';
    END IF;
    SELECT id, name, klub_id INTO a FROM public.athletes WHERE id = p_athlete_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Atlet tidak ditemukan'; END IF;
    IF a.klub_id = p_to_klub_id THEN RAISE EXCEPTION 'Atlet sudah berada di klub tersebut'; END IF;
    SELECT id, name, region INTO v_from FROM public.klub WHERE id = a.klub_id;
    SELECT id, name, region, created_by INTO v_to FROM public.klub WHERE id = p_to_klub_id;
    IF v_to.id IS NULL THEN RAISE EXCEPTION 'Klub tujuan tidak ditemukan'; END IF;
    IF v_role = 'cabang' AND (v_region IS NULL OR v_from.region IS DISTINCT FROM v_region OR v_to.region IS DISTINCT FROM v_region) THEN
        RAISE EXCEPTION 'Pengurus Cabang hanya dapat memindahkan atlet antarklub di wilayah %', COALESCE(v_region, '-');
    END IF;
    IF EXISTS (SELECT 1 FROM public.change_requests cr WHERE cr.target_id = p_athlete_id AND cr.status = 'pending') THEN
        RAISE EXCEPTION 'Atlet % masih punya pengajuan perubahan yang menunggu persetujuan. Setujui atau tolak dulu.', a.name;
    END IF;

    -- Pindah lintas wilayah (oleh provinsi): kepemilikan baris ikut pemilik klub tujuan, agar Pengurus Cabang
    -- wilayah baru dapat mengelola atlet tersebut (aturan owns_row migrasi 2400).
    UPDATE public.athletes SET klub_id = p_to_klub_id,
        created_by = CASE WHEN v_from.region IS DISTINCT FROM v_to.region THEN v_to.created_by ELSE created_by END
    WHERE id = p_athlete_id;
    INSERT INTO public.athlete_transfers (athlete_id, from_klub_id, to_klub_id, from_klub_name, to_klub_name, note, moved_by)
    VALUES (p_athlete_id, v_from.id, v_to.id, COALESCE(v_from.name, '-'), v_to.name, NULLIF(btrim(COALESCE(p_note, '')), ''), auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.transfer_athlete(uuid, uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.transfer_athlete(uuid, uuid, text) TO authenticated;
