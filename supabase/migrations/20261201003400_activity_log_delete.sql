-- =============================================================
-- 3400: Hapus riwayat aktivitas (khusus superadmin)
--  - delete_activity(ids)            : hapus satuan / beberapa baris terpilih (maks 500 per panggilan)
--  - delete_activity_range(dari, sampai, aksi?, modul?) : hapus rentang waktu, opsional terbatas aksi/modul
--  Hanya superadmin (bukan hak aktivitas.view yang bisa didelegasikan ke admin).
--  Setiap penghapusan dicatat sebagai baris baru (action 'purge', entity 'activity_log');
--  catatan purge milik superadmin tidak ikut terhapus, sebagai jejak audit.
-- =============================================================

-- Baris yang dilindungi: jejak penghapusan yang dibuat superadmin
CREATE OR REPLACE FUNCTION public.activity_protected(p_action TEXT, p_entity TEXT, p_user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p_action = 'purge' AND p_entity = 'activity_log'
       AND EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = p_user AND a.role = 'superadmin');
$$;
REVOKE ALL ON FUNCTION public.activity_protected(text, text, uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.delete_activity(p_ids BIGINT[])
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INT;
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat menghapus riwayat aktivitas'; END IF;
    IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN RETURN 0; END IF;
    IF cardinality(p_ids) > 500 THEN RAISE EXCEPTION 'Maksimal 500 baris per penghapusan'; END IF;
    DELETE FROM public.activity_log l
    WHERE l.id = ANY (p_ids) AND NOT public.activity_protected(l.action, l.entity, l.user_id);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN
        PERFORM public.log_activity('purge', 'activity_log', NULL,
            format('Menghapus %s riwayat aktivitas (pilihan)', n), jsonb_build_object('jumlah', n, 'mode', 'pilihan'));
    END IF;
    RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_activity(bigint[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_activity(bigint[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_activity_range(p_from TIMESTAMPTZ, p_to TIMESTAMPTZ, p_action TEXT DEFAULT NULL, p_entity TEXT DEFAULT NULL)
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INT;
BEGIN
    IF NOT public.is_superadmin() THEN RAISE EXCEPTION 'Hanya superadmin yang dapat menghapus riwayat aktivitas'; END IF;
    IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from THEN RAISE EXCEPTION 'Rentang tanggal tidak valid'; END IF;
    DELETE FROM public.activity_log l
    WHERE l.created_at >= p_from AND l.created_at < p_to
      AND (p_action IS NULL OR l.action = p_action)
      AND (p_entity IS NULL OR l.entity = p_entity)
      AND NOT public.activity_protected(l.action, l.entity, l.user_id);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN
        PERFORM public.log_activity('purge', 'activity_log', NULL,
            format('Menghapus %s riwayat aktivitas (rentang %s s.d. %s WIB%s%s)', n,
                to_char(p_from AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY'), to_char((p_to - interval '1 second') AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY'),
                CASE WHEN p_action IS NOT NULL THEN ', aksi ' || p_action ELSE '' END,
                CASE WHEN p_entity IS NOT NULL THEN ', modul ' || p_entity ELSE '' END),
            jsonb_build_object('jumlah', n, 'mode', 'rentang', 'dari', p_from, 'sampai', p_to, 'aksi', p_action, 'modul', p_entity));
    END IF;
    RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_activity_range(timestamptz, timestamptz, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_activity_range(timestamptz, timestamptz, text, text) TO authenticated;
