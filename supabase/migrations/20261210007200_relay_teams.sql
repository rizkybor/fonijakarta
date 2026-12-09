-- =============================================================
-- 7200: Event Relay (tim beranggota beberapa atlet)
--  - events.relay_enabled: event memakai tim relay.
--  - events.relay_class_mode: 'same' = semua anggota satu kelas (kelas tim = kelas anggota);
--                             'mix'  = boleh campur kelas (kategori tim diisi panitia, mis. Mix, Men, Women).
--  - events.relay_min (min 3) / relay_max (kosong = tanpa batas): jumlah anggota per tim.
--  - Tim disusun panitia dari peserta event; anggota boleh lintas klub; satu peserta hanya di satu tim.
--  - Kelola tim: Pengurus Provinsi (peserta.manage) atau penyelenggara event. Pengurus Cabang hanya melihat.
--  Idempoten: aman dijalankan ulang.
-- =============================================================
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS relay_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS relay_class_mode TEXT NOT NULL DEFAULT 'same';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS relay_min SMALLINT NOT NULL DEFAULT 3;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS relay_max SMALLINT;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_relay_valid') THEN
        ALTER TABLE public.events ADD CONSTRAINT events_relay_valid CHECK (
            relay_class_mode IN ('same', 'mix') AND relay_min BETWEEN 3 AND 20
            AND (relay_max IS NULL OR relay_max BETWEEN relay_min AND 20));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.relay_teams (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    name        TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
    category    TEXT NOT NULL CHECK (char_length(btrim(category)) BETWEEN 1 AND 30),
    bib         TEXT CHECK (bib IS NULL OR char_length(bib) <= 12),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS relay_teams_name_key ON public.relay_teams (event_id, lower(btrim(name)));
CREATE INDEX IF NOT EXISTS relay_teams_event_idx ON public.relay_teams (event_id);

CREATE TABLE IF NOT EXISTS public.relay_team_members (
    team_id        UUID NOT NULL REFERENCES public.relay_teams(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL REFERENCES public.event_participants(id) ON DELETE CASCADE,
    leg            SMALLINT NOT NULL CHECK (leg BETWEEN 1 AND 20),
    PRIMARY KEY (team_id, participant_id),
    UNIQUE (participant_id),
    UNIQUE (team_id, leg)
);

-- Hak kelola tim: provinsi (peserta.manage, tanpa wilayah) atau penyelenggara event.
CREATE OR REPLACE FUNCTION public.can_manage_relay(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (public.has_permission('peserta.manage') AND COALESCE(public.current_admin_role(), '') <> 'klub' AND public.my_region() IS NULL)
        OR public.owns_event(p_event_id);
$$;
CREATE OR REPLACE FUNCTION public.can_view_relay(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (public.has_permission('peserta.manage') AND COALESCE(public.current_admin_role(), '') <> 'klub')
        OR public.owns_event(p_event_id);
$$;

ALTER TABLE public.relay_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relay_team_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lihat tim relay" ON public.relay_teams;
CREATE POLICY "lihat tim relay" ON public.relay_teams FOR SELECT TO authenticated USING (public.can_view_relay(event_id));
DROP POLICY IF EXISTS "lihat anggota tim relay" ON public.relay_team_members;
CREATE POLICY "lihat anggota tim relay" ON public.relay_team_members FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.relay_teams t WHERE t.id = team_id AND public.can_view_relay(t.event_id)));
REVOKE ALL ON public.relay_teams, public.relay_team_members FROM anon;
GRANT SELECT ON public.relay_teams, public.relay_team_members TO authenticated;
-- Tulis hanya lewat fungsi di bawah (validasi aturan tim).

-- Simpan tim (baru bila p_team_id NULL). p_members: id peserta urut leg 1..n. Mengembalikan id tim.
CREATE OR REPLACE FUNCTION public.save_relay_team(p_event_id UUID, p_team_id UUID, p_name TEXT, p_category TEXT, p_members UUID[], p_bib TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    e RECORD; v_n INT; v_bad INT; v_classes TEXT[]; v_cat TEXT; v_id UUID; v_taken TEXT;
BEGIN
    IF NOT public.can_manage_relay(p_event_id) THEN RAISE EXCEPTION 'Anda tidak berwenang menyusun tim relay event ini.'; END IF;
    SELECT relay_enabled, relay_class_mode, relay_min, relay_max INTO e FROM public.events WHERE id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan.'; END IF;
    IF NOT e.relay_enabled THEN RAISE EXCEPTION 'Event ini bukan event relay.'; END IF;
    IF p_team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.relay_teams WHERE id = p_team_id AND event_id = p_event_id) THEN
        RAISE EXCEPTION 'Tim tidak ditemukan.';
    END IF;

    v_n := coalesce(cardinality(p_members), 0);
    IF v_n <> (SELECT count(DISTINCT m) FROM unnest(p_members) m) THEN RAISE EXCEPTION 'Ada atlet yang dipilih dua kali.'; END IF;
    IF v_n < e.relay_min THEN RAISE EXCEPTION 'Tim minimal % atlet (baru %).', e.relay_min, v_n; END IF;
    IF e.relay_max IS NOT NULL AND v_n > e.relay_max THEN RAISE EXCEPTION 'Tim maksimal % atlet (terpilih %).', e.relay_max, v_n; END IF;

    SELECT count(*) INTO v_bad FROM unnest(p_members) m
     WHERE NOT EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.id = m AND ep.event_id = p_event_id
                       AND ep.status NOT IN ('cancelled', 'pending', 'rejected'));
    IF v_bad > 0 THEN RAISE EXCEPTION 'Anggota tim harus peserta event ini yang terdaftar (tidak batal).'; END IF;

    SELECT string_agg(ep.name || ' (' || t.name || ')', ', ') INTO v_taken
      FROM public.relay_team_members tm JOIN public.relay_teams t ON t.id = tm.team_id JOIN public.event_participants ep ON ep.id = tm.participant_id
     WHERE tm.participant_id = ANY (p_members) AND tm.team_id IS DISTINCT FROM p_team_id;
    IF v_taken IS NOT NULL THEN RAISE EXCEPTION 'Sudah masuk tim lain: %.', v_taken; END IF;

    IF e.relay_class_mode = 'same' THEN
        SELECT array_agg(DISTINCT coalesce(ep.class, '?')) INTO v_classes FROM public.event_participants ep WHERE ep.id = ANY (p_members);
        IF cardinality(v_classes) <> 1 OR v_classes[1] = '?' THEN
            RAISE EXCEPTION 'Event ini relay kelas sama: semua anggota harus satu kelas (terpilih: %).', array_to_string(v_classes, ', ');
        END IF;
        v_cat := v_classes[1];
    ELSE
        v_cat := nullif(btrim(coalesce(p_category, '')), '');
        IF v_cat IS NULL THEN RAISE EXCEPTION 'Isi kategori tim (mis. Mix, Men, Women).'; END IF;
    END IF;

    IF p_team_id IS NULL THEN
        INSERT INTO public.relay_teams (event_id, name, category, bib) VALUES (p_event_id, btrim(p_name), left(v_cat, 30), nullif(btrim(coalesce(p_bib, '')), ''))
        RETURNING id INTO v_id;
    ELSE
        UPDATE public.relay_teams SET name = btrim(p_name), category = left(v_cat, 30), bib = nullif(btrim(coalesce(p_bib, '')), ''), updated_at = now()
         WHERE id = p_team_id RETURNING id INTO v_id;
        DELETE FROM public.relay_team_members WHERE team_id = v_id;
    END IF;
    INSERT INTO public.relay_team_members (team_id, participant_id, leg)
    SELECT v_id, m, o::SMALLINT FROM unnest(p_members) WITH ORDINALITY AS u(m, o);
    RETURN v_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Nama tim "%" sudah dipakai di event ini.', btrim(p_name);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_relay_team(p_team_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_event UUID;
BEGIN
    SELECT event_id INTO v_event FROM public.relay_teams WHERE id = p_team_id;
    IF v_event IS NULL THEN RAISE EXCEPTION 'Tim tidak ditemukan.'; END IF;
    IF NOT public.can_manage_relay(v_event) THEN RAISE EXCEPTION 'Anda tidak berwenang menghapus tim ini.'; END IF;
    DELETE FROM public.relay_teams WHERE id = p_team_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_relay_team(UUID, UUID, TEXT, TEXT, UUID[], TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_relay_team(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_relay_team(UUID, UUID, TEXT, TEXT, UUID[], TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_relay_team(UUID) TO authenticated;
