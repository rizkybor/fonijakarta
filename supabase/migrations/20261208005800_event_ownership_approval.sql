-- =============================================================
-- 5800: Event milik Pengurus Cabang & Klub + persetujuan satu tingkat (Fase 3)
--  - events.approval_status: draft | pending | approved | rejected (event lama = approved),
--    submitted_at, reviewed_at, reviewed_by, review_note.
--  - Hak baru: events.own (kelola event sendiri; bawaan Cabang & Klub),
--              events.review (setujui event; bawaan Admin & Cabang; superadmin selalu).
--  - Persetujuan cukup SATU kali: event klub oleh Pengcab wilayahnya ATAU Pengprov (superadmin/admin);
--    event cabang oleh Pengprov (superadmin/admin). RPC review_event + notifikasi.
--  - Publik hanya melihat event approved. Pemilik mengubah isi inti event yang sudah disetujui
--    (judul, tanggal, lokasi, deskripsi, poster, biaya, dst.) → kembali menunggu persetujuan.
--  - Penyelenggara (cabang/klub pemilik) mengelola peserta & registrasi ulang event miliknya.
-- Butuh migrasi 5500 & 5700. Idempoten: aman dijalankan ulang.
-- =============================================================

-- 1) Kolom persetujuan
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_approval_status_check;
ALTER TABLE public.events ADD CONSTRAINT events_approval_status_check CHECK (approval_status IN ('draft', 'pending', 'approved', 'rejected'));
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_review_note_check;
ALTER TABLE public.events ADD CONSTRAINT events_review_note_check CHECK (review_note IS NULL OR char_length(review_note) <= 500);
CREATE INDEX IF NOT EXISTS events_owner_idx ON public.events (owner_level, owner_region, owner_klub_id);
CREATE INDEX IF NOT EXISTS events_approval_idx ON public.events (approval_status);

-- 2) Hak akses
INSERT INTO public.role_permissions (role, key, allowed)
SELECT r.role, k.key,
       (k.key = 'events.own' AND r.role IN ('cabang', 'klub')) OR (k.key = 'events.review' AND r.role IN ('admin', 'cabang'))
FROM (VALUES ('admin'), ('humas'), ('bendahara'), ('cabang'), ('klub')) r(role)
CROSS JOIN (VALUES ('events.own'), ('events.review')) k(key)
ON CONFLICT (role, key) DO NOTHING;

-- 3) Fungsi bantu
CREATE OR REPLACE FUNCTION public.can_own_event(p_level TEXT, p_region TEXT, p_klub UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('events.own') AND CASE public.current_admin_role()
        WHEN 'cabang' THEN p_level = 'cabang' AND p_region IS NOT NULL AND p_region = public.my_region()
        WHEN 'klub'   THEN p_level = 'klub' AND p_klub IS NOT NULL AND p_klub = public.my_klub_id()
        ELSE false END;
$$;

CREATE OR REPLACE FUNCTION public.can_review_event(p_level TEXT, p_region TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_permission('events.review') AND CASE
        WHEN public.current_admin_role() IN ('superadmin', 'admin') THEN p_level IN ('cabang', 'klub')
        WHEN public.current_admin_role() = 'cabang' THEN p_level = 'klub' AND p_region IS NOT NULL AND p_region = public.my_region()
        ELSE false END;
$$;

CREATE OR REPLACE FUNCTION public.owns_event(p_event_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.events e WHERE e.id = p_event_id AND public.can_own_event(e.owner_level, e.owner_region, e.owner_klub_id));
$$;

-- 4) RLS events: baca (publik hanya approved), tulis oleh pemilik
DO $$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'events' AND cmd = 'SELECT' LOOP
        EXECUTE format('DROP POLICY %I ON public.events', r.policyname);
    END LOOP;
END $$;
CREATE POLICY "baca events" ON public.events FOR SELECT TO anon, authenticated
    USING (approval_status = 'approved'
        OR public.can_own_event(owner_level, owner_region, owner_klub_id)
        OR (approval_status <> 'draft' AND public.can_review_event(owner_level, owner_region)));

DROP POLICY IF EXISTS "pemilik event tambah" ON public.events;
CREATE POLICY "pemilik event tambah" ON public.events FOR INSERT TO authenticated
    WITH CHECK (public.can_own_event(owner_level, owner_region, owner_klub_id));
DROP POLICY IF EXISTS "pemilik event ubah" ON public.events;
CREATE POLICY "pemilik event ubah" ON public.events FOR UPDATE TO authenticated
    USING (public.can_own_event(owner_level, owner_region, owner_klub_id))
    WITH CHECK (public.can_own_event(owner_level, owner_region, owner_klub_id));
DROP POLICY IF EXISTS "pemilik event hapus" ON public.events;
CREATE POLICY "pemilik event hapus" ON public.events FOR DELETE TO authenticated
    USING (public.can_own_event(owner_level, owner_region, owner_klub_id) AND approval_status <> 'approved');

-- 5) Penjaga alur persetujuan
CREATE OR REPLACE FUNCTION public.events_approval_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r TEXT := public.current_admin_role();
BEGIN
    IF current_setting('app.event_review', true) = '1' OR auth.uid() IS NULL THEN RETURN NEW; END IF;
    IF r IN ('cabang', 'klub') THEN
        IF TG_OP = 'INSERT' THEN
            IF r = 'cabang' THEN
                NEW.owner_level := 'cabang'; NEW.owner_region := public.my_region(); NEW.owner_klub_id := NULL;
                IF NEW.registration_mode = 'internal' THEN NEW.registration_mode := 'antar_klub'; END IF;
            ELSE
                NEW.owner_level := 'klub'; NEW.owner_klub_id := public.my_klub_id();
                NEW.owner_region := (SELECT k.region FROM public.klub k WHERE k.id = NEW.owner_klub_id);
            END IF;
            IF NEW.approval_status IS NULL OR NEW.approval_status NOT IN ('draft', 'pending') THEN NEW.approval_status := 'pending'; END IF;
            NEW.submitted_at := CASE WHEN NEW.approval_status = 'pending' THEN now() END;
            NEW.reviewed_at := NULL; NEW.reviewed_by := NULL; NEW.review_note := NULL;
        ELSE
            NEW.owner_level := OLD.owner_level; NEW.owner_region := OLD.owner_region; NEW.owner_klub_id := OLD.owner_klub_id;
            NEW.reviewed_at := OLD.reviewed_at; NEW.reviewed_by := OLD.reviewed_by;
            IF NEW.approval_status IS DISTINCT FROM OLD.approval_status AND NEW.approval_status IN ('approved', 'rejected') THEN
                RAISE EXCEPTION 'Persetujuan event hanya dapat diberikan Pengurus Cabang/Provinsi';
            END IF;
            IF NEW.owner_level = 'cabang' AND NEW.registration_mode = 'internal' THEN NEW.registration_mode := 'antar_klub'; END IF;
            -- Isi inti berubah pada event yang sudah disetujui → ajukan ulang.
            IF OLD.approval_status = 'approved' AND ROW(NEW.title, NEW.starts_at, NEW.ends_at, NEW.location, NEW.type, NEW.category,
                   NEW.description, NEW.image, NEW.organizer, NEW.registration_link, NEW.registration_mode,
                   NEW.is_paid, NEW.fee_amount, NEW.payment_info)
               IS DISTINCT FROM ROW(OLD.title, OLD.starts_at, OLD.ends_at, OLD.location, OLD.type, OLD.category,
                   OLD.description, OLD.image, OLD.organizer, OLD.registration_link, OLD.registration_mode,
                   OLD.is_paid, OLD.fee_amount, OLD.payment_info) THEN
                NEW.approval_status := 'pending';
            END IF;
            IF NEW.approval_status = 'pending' AND OLD.approval_status IS DISTINCT FROM 'pending' THEN
                NEW.submitted_at := now(); NEW.review_note := NULL;
            END IF;
        END IF;
    ELSE
        -- Pengurus Provinsi: event buatannya langsung tayang; status persetujuan hanya lewat review_event.
        IF TG_OP = 'INSERT' THEN
            IF NEW.owner_level IS NULL OR NEW.owner_level = 'provinsi' THEN
                NEW.owner_level := 'provinsi'; NEW.owner_region := NULL; NEW.owner_klub_id := NULL; NEW.approval_status := 'approved';
            END IF;
        ELSE
            NEW.approval_status := OLD.approval_status; NEW.submitted_at := OLD.submitted_at;
            NEW.reviewed_at := OLD.reviewed_at; NEW.reviewed_by := OLD.reviewed_by; NEW.review_note := OLD.review_note;
            NEW.owner_level := OLD.owner_level; NEW.owner_region := OLD.owner_region; NEW.owner_klub_id := OLD.owner_klub_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_events_approval_guard ON public.events;
CREATE TRIGGER trg_events_approval_guard BEFORE INSERT OR UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.events_approval_guard();

-- 6) Notifikasi ke penyetuju saat event diajukan
CREATE OR REPLACE FUNCTION public.events_notify_submit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who TEXT;
BEGIN
    IF NEW.approval_status <> 'pending' OR (TG_OP = 'UPDATE' AND OLD.approval_status = 'pending') THEN RETURN NEW; END IF;
    who := CASE WHEN NEW.owner_level = 'klub' THEN COALESCE((SELECT k.name FROM public.klub k WHERE k.id = NEW.owner_klub_id), 'Klub')
                ELSE 'Pengurus Cabang ' || COALESCE(NEW.owner_region, '') END;
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT a.user_id, 'Event menunggu persetujuan', NEW.title || ' · ' || who, '/admin/events/' || NEW.id, 'info'
    FROM public.admin_users a
    WHERE a.user_id IS DISTINCT FROM auth.uid() AND (
        a.role = 'superadmin'
        OR (a.role = 'admin' AND NEW.owner_level IN ('cabang', 'klub')
            AND EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role = 'admin' AND rp.key = 'events.review' AND rp.allowed))
        OR (a.role = 'cabang' AND NEW.owner_level = 'klub' AND a.region = NEW.owner_region
            AND EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role = 'cabang' AND rp.key = 'events.review' AND rp.allowed)));
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_events_notify_submit ON public.events;
CREATE TRIGGER trg_events_notify_submit AFTER INSERT OR UPDATE OF approval_status ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.events_notify_submit();

-- 7) Setujui / tolak (satu kali, oleh siapa pun yang berwenang)
CREATE OR REPLACE FUNCTION public.review_event(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e RECORD; v_note TEXT := NULLIF(btrim(COALESCE(p_note, '')), ''); v_status TEXT;
BEGIN
    SELECT ev.id, ev.title, ev.owner_level, ev.owner_region, ev.owner_klub_id, ev.approval_status INTO e
      FROM public.events ev WHERE ev.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event tidak ditemukan'; END IF;
    IF NOT public.can_review_event(e.owner_level, e.owner_region) THEN RAISE EXCEPTION 'Anda tidak berwenang menyetujui event ini'; END IF;
    IF e.approval_status <> 'pending' THEN RAISE EXCEPTION 'Event ini tidak sedang menunggu persetujuan (mungkin sudah diproses penyetuju lain)'; END IF;
    IF NOT p_approve AND v_note IS NULL THEN RAISE EXCEPTION 'Isi alasan penolakan'; END IF;
    IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN RAISE EXCEPTION 'Catatan maksimal 500 karakter'; END IF;
    v_status := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
    PERFORM set_config('app.event_review', '1', true);
    UPDATE public.events SET approval_status = v_status, reviewed_at = now(), reviewed_by = auth.uid(), review_note = v_note WHERE id = p_id;
    PERFORM set_config('app.event_review', '0', true);
    INSERT INTO public.notifications (user_id, title, body, href, kind)
    SELECT a.user_id, CASE WHEN p_approve THEN 'Event disetujui' ELSE 'Event ditolak' END,
           e.title || COALESCE(' · ' || v_note, ''), '/admin/events/' || e.id, CASE WHEN p_approve THEN 'success' ELSE 'warning' END
    FROM public.admin_users a
    WHERE (e.owner_level = 'klub' AND a.role = 'klub' AND a.klub_id = e.owner_klub_id)
       OR (e.owner_level = 'cabang' AND a.role = 'cabang' AND a.region = e.owner_region);
    RETURN v_status;
END;
$$;

-- 8) Poster event: pemilik event (events.own) boleh unggah ke media/events/
CREATE OR REPLACE FUNCTION public.can_upload_media(p_folder TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE p_folder
        WHEN 'berita'  THEN public.has_permission('berita.manage')
        WHEN 'events'  THEN public.has_permission('events.manage')
                            OR (public.current_admin_role() IN ('cabang', 'klub') AND public.has_permission('events.own'))
        WHEN 'maps'    THEN public.has_permission('peta.manage')
        WHEN 'logos'   THEN public.has_permission('partner.manage') OR public.has_permission('pengumuman.manage')
        WHEN 'klub'    THEN public.has_permission('klub.manage') OR public.current_admin_role() = 'klub'
        WHEN 'beranda' THEN public.has_permission('beranda.manage')
        WHEN 'galeri'  THEN public.has_permission('galeri.manage')
        ELSE false END;
$$;

-- 9) Peserta & registrasi ulang: penyelenggara (pemilik event) mengelola event miliknya
DROP POLICY IF EXISTS "kelola peserta event" ON public.event_participants;
CREATE POLICY "kelola peserta event" ON public.event_participants FOR ALL TO authenticated
    USING (public.can_manage_participant(klub_id) OR public.owns_event(event_id))
    WITH CHECK (public.can_manage_participant(klub_id) OR public.owns_event(event_id));

DROP FUNCTION IF EXISTS public.checkin_list(uuid);
CREATE FUNCTION public.checkin_list(p_event_id UUID)
RETURNS TABLE (id UUID, name TEXT, gender TEXT, class TEXT, bib TEXT, status TEXT, checked_in_at TIMESTAMPTZ,
               klub_name TEXT, region TEXT, origin_type TEXT, origin_name TEXT, has_athlete BOOLEAN, has_fidi BOOLEAN,
               member_no TEXT, ticket_code TEXT, notes TEXT,
               payment_status TEXT, amount_due INTEGER, paid_amount INTEGER, payment_method TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.id, p.name, p.gender, p.class, p.bib, p.status, p.checked_in_at,
           k.name, k.region, p.origin_type, p.origin_name, p.athlete_id IS NOT NULL, a.member_no IS NOT NULL,
           a.member_no, p.ticket_code, p.notes,
           CASE WHEN e.is_paid THEN p.payment_status ELSE NULL END,
           CASE WHEN e.is_paid THEN COALESCE(p.fee_amount, e.fee_amount) ELSE NULL END,
           CASE WHEN e.is_paid THEN p.paid_amount ELSE NULL END,
           CASE WHEN e.is_paid THEN p.payment_method ELSE NULL END
    FROM public.event_participants p
    JOIN public.events e ON e.id = p.event_id
    LEFT JOIN public.klub k ON k.id = p.klub_id
    LEFT JOIN public.athletes a ON a.id = p.athlete_id
    WHERE p.event_id = p_event_id
      AND (
        (COALESCE(public.current_admin_role(), '') <> 'klub'
            AND (public.has_permission('registrasi.checkin') OR public.can_manage_participant(p.klub_id)))
        OR public.can_own_event(e.owner_level, e.owner_region, e.owner_klub_id))
    ORDER BY p.name;
$$;

CREATE OR REPLACE FUNCTION public.can_checkin_participant(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (COALESCE(public.current_admin_role(), '') <> 'klub' AND public.has_permission('registrasi.checkin'))
        OR EXISTS (SELECT 1 FROM public.event_participants ep WHERE ep.id = p_id AND public.owns_event(ep.event_id));
$$;

CREATE OR REPLACE FUNCTION public.checkin_set(p_id UUID, p_status TEXT)
RETURNS TABLE (status TEXT, checked_in_at TIMESTAMPTZ, already BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur TEXT; cur_at TIMESTAMPTZ;
BEGIN
    IF NOT public.can_checkin_participant(p_id) THEN RAISE EXCEPTION 'Tidak berwenang melakukan registrasi ulang'; END IF;
    IF p_status NOT IN ('checked_in', 'registered', 'no_show') THEN RAISE EXCEPTION 'Status tidak valid'; END IF;
    SELECT ep.status, ep.checked_in_at INTO cur, cur_at FROM public.event_participants ep WHERE ep.id = p_id FOR UPDATE;
    IF cur IS NULL THEN RAISE EXCEPTION 'Peserta tidak ditemukan'; END IF;
    IF cur = 'cancelled' THEN RAISE EXCEPTION 'Peserta ini berstatus Batal'; END IF;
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

CREATE OR REPLACE FUNCTION public.checkin_pay(p_id UUID, p_method TEXT, p_amount INTEGER, p_checkin BOOLEAN DEFAULT true)
RETURNS TABLE (status TEXT, checked_in_at TIMESTAMPTZ, payment_status TEXT, paid_amount INTEGER, already BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_status TEXT; v_at TIMESTAMPTZ; v_pay TEXT; v_paid INTEGER; v_is_paid BOOLEAN; v_onsite BOOLEAN;
BEGIN
    IF NOT public.can_checkin_participant(p_id) THEN RAISE EXCEPTION 'Tidak berwenang melakukan registrasi ulang'; END IF;
    IF p_method NOT IN ('tunai', 'transfer', 'qris', 'lainnya') THEN RAISE EXCEPTION 'Metode pembayaran tidak valid'; END IF;
    IF p_amount IS NULL OR p_amount < 0 OR p_amount > 100000000 THEN RAISE EXCEPTION 'Nominal tidak valid'; END IF;
    SELECT ep.status, ep.checked_in_at, ep.payment_status, ep.paid_amount, e.is_paid, e.onsite_payment
      INTO v_status, v_at, v_pay, v_paid, v_is_paid, v_onsite
      FROM public.event_participants ep JOIN public.events e ON e.id = ep.event_id
     WHERE ep.id = p_id FOR UPDATE OF ep;
    IF NOT FOUND THEN RAISE EXCEPTION 'Peserta tidak ditemukan'; END IF;
    IF NOT v_is_paid THEN RAISE EXCEPTION 'Event ini gratis'; END IF;
    IF NOT v_onsite THEN RAISE EXCEPTION 'Event ini tidak menerima pembayaran di tempat'; END IF;
    IF v_status = 'cancelled' THEN RAISE EXCEPTION 'Peserta ini berstatus Batal'; END IF;
    IF v_pay <> 'unpaid' THEN
        RETURN QUERY SELECT v_status, v_at, v_pay, v_paid, true; RETURN;
    END IF;
    UPDATE public.event_participants ep SET
        payment_status = 'paid', paid_amount = p_amount, paid_at = now(), payment_method = p_method, paid_by = auth.uid(),
        status = CASE WHEN p_checkin AND ep.status <> 'checked_in' THEN 'checked_in' ELSE ep.status END,
        checked_in_at = CASE WHEN p_checkin AND ep.status <> 'checked_in' THEN now() ELSE ep.checked_in_at END,
        checked_in_by = CASE WHEN p_checkin AND ep.status <> 'checked_in' THEN auth.uid() ELSE ep.checked_in_by END
    WHERE ep.id = p_id
    RETURNING ep.status, ep.checked_in_at, ep.payment_status, ep.paid_amount INTO v_status, v_at, v_pay, v_paid;
    RETURN QUERY SELECT v_status, v_at, v_pay, v_paid, false;
END;
$$;

-- 10) set_permission: hak events.own hanya untuk Cabang/Klub, events.review tidak untuk Klub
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
        OR (p_key IN ('akun.manage', 'peserta.manage', 'registrasi.checkin', 'events.review') AND p_role = 'klub')
        OR (p_key = 'events.own' AND p_role NOT IN ('cabang', 'klub'))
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
    FOREACH f IN ARRAY ARRAY['can_own_event(text,text,uuid)', 'can_review_event(text,text)', 'owns_event(uuid)', 'review_event(uuid,boolean,text)',
                             'checkin_list(uuid)', 'checkin_set(uuid,text)', 'checkin_pay(uuid,text,integer,boolean)', 'can_checkin_participant(uuid)',
                             'set_permission(text,text,boolean)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
-- Dipakai policy baca events (juga untuk pengunjung anonim).
GRANT EXECUTE ON FUNCTION public.can_own_event(text,text,uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.can_review_event(text,text) TO anon;
REVOKE ALL ON FUNCTION public.events_approval_guard() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.events_notify_submit() FROM public, anon, authenticated;
