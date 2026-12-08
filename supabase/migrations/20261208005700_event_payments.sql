-- =============================================================
-- 5700: Event berbayar & pembayaran peserta
--  - events: is_paid (default false = gratis), fee_amount (Rp per peserta), payment_info (rekening/instruksi),
--            onsite_payment (boleh bayar di tempat saat registrasi ulang).
--  - event_participants: payment_status (unpaid | paid | waived), fee_amount (biaya khusus peserta; NULL = biaya event),
--            paid_amount, paid_at, payment_method (tunai | transfer | qris | lainnya), payment_ref, paid_by.
--  - checkin_list mengembalikan status bayar & tagihan; checkin_pay mencatat pembayaran di tempat (+ tandai hadir).
-- Butuh migrasi 5500. Idempoten: aman dijalankan ulang.
-- =============================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS fee_amount INTEGER;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS payment_info TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS onsite_payment BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_fee_amount_check;
ALTER TABLE public.events ADD CONSTRAINT events_fee_amount_check CHECK (fee_amount IS NULL OR fee_amount BETWEEN 0 AND 100000000);
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_payment_info_check;
ALTER TABLE public.events ADD CONSTRAINT events_payment_info_check CHECK (payment_info IS NULL OR char_length(payment_info) <= 1000);

ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS fee_amount INTEGER;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS paid_amount INTEGER;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS payment_ref TEXT;
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS paid_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_payment_status_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_payment_status_check CHECK (payment_status IN ('unpaid', 'paid', 'waived'));
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_payment_method_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_payment_method_check CHECK (payment_method IS NULL OR payment_method IN ('tunai', 'transfer', 'qris', 'lainnya'));
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_amounts_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_amounts_check CHECK (
    (fee_amount IS NULL OR fee_amount BETWEEN 0 AND 100000000) AND (paid_amount IS NULL OR paid_amount BETWEEN 0 AND 100000000));
ALTER TABLE public.event_participants DROP CONSTRAINT IF EXISTS event_participants_payment_ref_check;
ALTER TABLE public.event_participants ADD CONSTRAINT event_participants_payment_ref_check CHECK (payment_ref IS NULL OR char_length(payment_ref) <= 150);

-- Registrasi ulang: tambah kolom pembayaran (tipe kembalian berubah → DROP dulu).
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
      AND (public.has_permission('registrasi.checkin') OR public.can_manage_participant(p.klub_id))
      AND COALESCE(public.current_admin_role(), '') <> 'klub'
    ORDER BY p.name;
$$;

-- Terima pembayaran di meja registrasi ulang (opsional sekaligus tandai hadir).
CREATE OR REPLACE FUNCTION public.checkin_pay(p_id UUID, p_method TEXT, p_amount INTEGER, p_checkin BOOLEAN DEFAULT true)
RETURNS TABLE (status TEXT, checked_in_at TIMESTAMPTZ, payment_status TEXT, paid_amount INTEGER, already BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_status TEXT; v_at TIMESTAMPTZ; v_pay TEXT; v_paid INTEGER; v_is_paid BOOLEAN; v_onsite BOOLEAN;
BEGIN
    IF NOT public.has_permission('registrasi.checkin') OR COALESCE(public.current_admin_role(), '') = 'klub' THEN
        RAISE EXCEPTION 'Tidak berwenang melakukan registrasi ulang';
    END IF;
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
    -- Sudah lunas/dibebaskan (mis. dicatat meja lain): jangan catat dua kali.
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

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['checkin_list(uuid)', 'checkin_pay(uuid,text,integer,boolean)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;
