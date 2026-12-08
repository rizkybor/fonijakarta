-- =============================================================
-- 5500: Peserta event & registrasi ulang (Fase 1)
--  - events: penyelenggara (owner_level/owner_region/owner_klub_id, disiapkan untuk event milik Cabang/Klub)
--            dan jenis pendaftaran (registration_mode): internal | antar_klub | umum.
--  - event_participants: daftar peserta per event. Klub, data atlet SISDAT, maupun kartu FIDI TIDAK wajib;
--    peserta tanpa data atlet ditandai (athlete_id NULL) sebagai "Belum terdaftar sebagai atlet".
--  - Hak baru: peserta.manage (kelola daftar peserta) dan registrasi.checkin (layar registrasi ulang).
--    Bawaan: Admin & Pengurus Cabang. Cabang hanya peserta dari klub di wilayahnya.
--  - Registrasi ulang lewat RPC (checkin_list / checkin_set) yang hanya mengembalikan kolom non-pribadi,
--    sehingga petugas bisa meng-check-in semua peserta tanpa melihat WA / tahun lahir / kontak darurat.
-- Butuh migrasi 5300. Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Kolom event
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS owner_level TEXT NOT NULL DEFAULT 'provinsi';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS owner_region TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS owner_klub_id UUID REFERENCES public.klub (id) ON DELETE SET NULL;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_mode TEXT NOT NULL DEFAULT 'antar_klub';
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_owner_level_check;
ALTER TABLE public.events ADD CONSTRAINT events_owner_level_check CHECK (owner_level IN ('provinsi', 'cabang', 'klub'));
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_registration_mode_check;
ALTER TABLE public.events ADD CONSTRAINT events_registration_mode_check CHECK (registration_mode IN ('internal', 'antar_klub', 'umum'));

-- 2) Tabel peserta
CREATE TABLE IF NOT EXISTS public.event_participants (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id          UUID NOT NULL REFERENCES public.events (id) ON DELETE CASCADE,
    athlete_id        UUID REFERENCES public.athletes (id) ON DELETE SET NULL,
    klub_id           UUID REFERENCES public.klub (id) ON DELETE SET NULL,
    origin_type       TEXT NOT NULL DEFAULT 'klub' CHECK (origin_type IN ('klub', 'sekolah', 'instansi', 'komunitas', 'perorangan')),
    origin_name       TEXT CHECK (origin_name IS NULL OR char_length(origin_name) <= 150),
    name              TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
    gender            TEXT NOT NULL CHECK (gender IN ('L', 'P')),
    birth_year        INTEGER CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100),
    phone             TEXT CHECK (phone IS NULL OR char_length(phone) <= 30),
    emergency_contact TEXT CHECK (emergency_contact IS NULL OR char_length(emergency_contact) <= 150),
    class             TEXT CHECK (class IS NULL OR char_length(class) <= 10),
    bib               TEXT CHECK (bib IS NULL OR char_length(bib) <= 12),
    status            TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'checked_in', 'no_show', 'cancelled')),
    checked_in_at     TIMESTAMPTZ,
    checked_in_by     UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    source            TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'import', 'onsite', 'sisdat', 'public')),
    notes             TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    ticket_code       TEXT NOT NULL DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 10)),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by        UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    updated_by        UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS event_participants_ticket_key ON public.event_participants (ticket_code);
CREATE UNIQUE INDEX IF NOT EXISTS event_participants_athlete_key ON public.event_participants (event_id, athlete_id) WHERE athlete_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS event_participants_bib_key ON public.event_participants (event_id, lower(bib)) WHERE bib IS NOT NULL;
CREATE INDEX IF NOT EXISTS event_participants_event_idx ON public.event_participants (event_id, status);
CREATE INDEX IF NOT EXISTS event_participants_klub_idx ON public.event_participants (event_id, klub_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.event_participants;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_set_audit ON public.event_participants;
CREATE TRIGGER trg_set_audit BEFORE INSERT OR UPDATE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.set_audit();
DROP TRIGGER IF EXISTS trg_log_activity ON public.event_participants;
CREATE TRIGGER trg_log_activity AFTER INSERT OR UPDATE OR DELETE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.trg_log_activity();

-- 3) Hak akses
INSERT INTO public.role_permissions (role, key, allowed)
SELECT r.role, k.key, r.role IN ('admin', 'cabang')
FROM (VALUES ('admin'), ('humas'), ('bendahara'), ('cabang'), ('klub')) r(role)
CROSS JOIN (VALUES ('peserta.manage'), ('registrasi.checkin')) k(key)
ON CONFLICT (role, key) DO NOTHING;

-- Kelola peserta dengan klub tertentu: provinsi semua; cabang hanya klub di wilayahnya (peserta tanpa klub: provinsi saja).
CREATE OR REPLACE FUNCTION public.can_manage_participant(p_klub_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('peserta.manage') AND COALESCE(public.current_admin_role(), '') <> 'klub' AND (
        public.my_region() IS NULL
        OR (p_klub_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.klub k WHERE k.id = p_klub_id AND k.region = public.my_region()))
    );
$$;

ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "kelola peserta event" ON public.event_participants;
CREATE POLICY "kelola peserta event" ON public.event_participants FOR ALL TO authenticated
    USING (public.can_manage_participant(klub_id)) WITH CHECK (public.can_manage_participant(klub_id));
REVOKE ALL ON public.event_participants FROM anon;

-- 4) Registrasi ulang: daftar ringkas (tanpa data pribadi) & ubah status hadir
CREATE OR REPLACE FUNCTION public.checkin_list(p_event_id UUID)
RETURNS TABLE (id UUID, name TEXT, gender TEXT, class TEXT, bib TEXT, status TEXT, checked_in_at TIMESTAMPTZ,
               klub_name TEXT, region TEXT, origin_type TEXT, origin_name TEXT, has_athlete BOOLEAN, has_fidi BOOLEAN,
               member_no TEXT, ticket_code TEXT, notes TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.id, p.name, p.gender, p.class, p.bib, p.status, p.checked_in_at,
           k.name, k.region, p.origin_type, p.origin_name, p.athlete_id IS NOT NULL, a.member_no IS NOT NULL,
           a.member_no, p.ticket_code, p.notes
    FROM public.event_participants p
    LEFT JOIN public.klub k ON k.id = p.klub_id
    LEFT JOIN public.athletes a ON a.id = p.athlete_id
    WHERE p.event_id = p_event_id
      AND (public.has_permission('registrasi.checkin') OR public.can_manage_participant(p.klub_id))
      AND COALESCE(public.current_admin_role(), '') <> 'klub'
    ORDER BY p.name;
$$;

CREATE OR REPLACE FUNCTION public.checkin_set(p_id UUID, p_status TEXT)
RETURNS TABLE (status TEXT, checked_in_at TIMESTAMPTZ, already BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur TEXT; cur_at TIMESTAMPTZ;
BEGIN
    IF NOT public.has_permission('registrasi.checkin') OR COALESCE(public.current_admin_role(), '') = 'klub' THEN
        RAISE EXCEPTION 'Tidak berwenang melakukan registrasi ulang';
    END IF;
    IF p_status NOT IN ('checked_in', 'registered', 'no_show') THEN RAISE EXCEPTION 'Status tidak valid'; END IF;
    SELECT ep.status, ep.checked_in_at INTO cur, cur_at FROM public.event_participants ep WHERE ep.id = p_id FOR UPDATE;
    IF cur IS NULL THEN RAISE EXCEPTION 'Peserta tidak ditemukan'; END IF;
    IF cur = 'cancelled' THEN RAISE EXCEPTION 'Peserta ini berstatus Batal'; END IF;
    -- Sudah hadir (mis. dicatat meja lain): kembalikan data lama tanpa mengubah jam hadir.
    IF p_status = 'checked_in' AND cur = 'checked_in' THEN
        RETURN QUERY SELECT cur, cur_at, true; RETURN;
    END IF;
    UPDATE public.event_participants ep SET
        status = p_status,
        checked_in_at = CASE WHEN p_status = 'checked_in' THEN now() ELSE NULL END,
        checked_in_by = CASE WHEN p_status = 'checked_in' THEN auth.uid() ELSE NULL END
    WHERE ep.id = p_id;
    RETURN QUERY SELECT p_status, CASE WHEN p_status = 'checked_in' THEN now() ELSE NULL::TIMESTAMPTZ END, false;
END;
$$;

-- 5) Hak peserta/registrasi tidak berlaku untuk akun klub (fase ini); set_permission menolaknya.
CREATE OR REPLACE FUNCTION public.set_permission(p_role TEXT, p_key TEXT, p_allowed BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.is_superadmin() OR (public.current_admin_role() IN ('admin', 'humas', 'bendahara') AND public.has_permission('peran.manage'))) THEN
        RAISE EXCEPTION 'Tidak berwenang mengubah hak akses';
    END IF;
    IF p_role NOT IN ('admin', 'humas', 'bendahara', 'cabang', 'klub') THEN RAISE EXCEPTION 'Peran tidak valid'; END IF;
    IF p_key IN ('akun.manage', 'peran.manage') AND NOT public.is_superadmin() THEN
        RAISE EXCEPTION 'Hak kelola akun dan peran hanya bisa diubah superadmin';
    END IF;
    IF p_allowed AND (
        (p_key = 'peran.manage' AND p_role IN ('cabang', 'klub'))
        OR (p_key IN ('akun.manage', 'peserta.manage', 'registrasi.checkin') AND p_role = 'klub')
    ) THEN
        RAISE EXCEPTION 'Hak ini tidak berlaku untuk peran tersebut';
    END IF;
    INSERT INTO public.role_permissions (role, key, allowed) VALUES (p_role, p_key, p_allowed)
    ON CONFLICT (role, key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['can_manage_participant(uuid)', 'checkin_list(uuid)', 'checkin_set(uuid,text)', 'set_permission(text,text,boolean)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
