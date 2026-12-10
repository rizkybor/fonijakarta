-- =============================================================================
-- 7300: Status delegasi berpengaruh + syarat atlet delegasi
--   Draf    : semua bisa diubah.
--   Final   : daftar kontingen terkunci (kategori & atlet tidak bisa ditambah/dihapus/dipindah).
--             No. dada, hasil, dan catatan tetap bisa diisi.
--   Selesai : semua terkunci, termasuk hasil. Untuk koreksi, ubah status kembali.
--   Delegasi hanya bisa dihapus saat Draf.
--   Atlet yang didaftarkan harus berstatus Aktif dan berasal dari klub terdaftar.
-- Idempoten.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.delegation_status_of(p_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT status FROM public.delegations WHERE id = p_id;
$$;

-- Delegasi: hapus hanya saat Draf -------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_delegation_lock()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD.status <> 'draft' THEN
        RAISE EXCEPTION 'Delegasi berstatus % tidak bisa dihapus. Ubah status ke Draf terlebih dahulu.',
            CASE OLD.status WHEN 'final' THEN 'Final' ELSE 'Selesai' END;
    END IF;
    RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS trg_delegation_lock ON public.delegations;
CREATE TRIGGER trg_delegation_lock BEFORE DELETE ON public.delegations
    FOR EACH ROW EXECUTE FUNCTION public.trg_delegation_lock();

-- Kategori: tambah/ubah/hapus hanya saat Draf ------------------------------
CREATE OR REPLACE FUNCTION public.trg_delegation_category_lock()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE st TEXT;
BEGIN
    st := public.delegation_status_of(CASE WHEN TG_OP = 'DELETE' THEN OLD.delegation_id ELSE NEW.delegation_id END);
    -- st NULL = delegasi induk sedang dihapus (cascade) → biarkan
    IF st IS NOT NULL AND st <> 'draft' THEN
        RAISE EXCEPTION 'Daftar kontingen sudah dikunci (status %). Ubah status ke Draf untuk mengubah kategori.',
            CASE st WHEN 'final' THEN 'Final' ELSE 'Selesai' END;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
DROP TRIGGER IF EXISTS trg_delegation_category_lock ON public.delegation_categories;
CREATE TRIGGER trg_delegation_category_lock BEFORE INSERT OR UPDATE OR DELETE ON public.delegation_categories
    FOR EACH ROW EXECUTE FUNCTION public.trg_delegation_category_lock();

-- Atlet delegasi -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_delegation_athlete_lock()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st TEXT; a_status TEXT; k_reg BOOLEAN; a_name TEXT;
BEGIN
    st := public.delegation_status_of(CASE WHEN TG_OP = 'DELETE' THEN OLD.delegation_id ELSE NEW.delegation_id END);
    IF st IS NULL THEN RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END; END IF;

    IF TG_OP IN ('INSERT', 'DELETE')
       OR (TG_OP = 'UPDATE' AND (NEW.category_id IS DISTINCT FROM OLD.category_id OR NEW.athlete_id IS DISTINCT FROM OLD.athlete_id)) THEN
        IF st <> 'draft' THEN
            RAISE EXCEPTION 'Daftar kontingen sudah dikunci (status %). Ubah status ke Draf untuk menambah, mengeluarkan, atau memindah atlet.',
                CASE st WHEN 'final' THEN 'Final' ELSE 'Selesai' END;
        END IF;
    ELSIF st = 'completed' THEN
        RAISE EXCEPTION 'Delegasi sudah Selesai; hasil terkunci. Ubah status ke Final untuk mengoreksi hasil.';
    END IF;

    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.athlete_id IS DISTINCT FROM OLD.athlete_id) THEN
        SELECT a.status, k.registered, a.name INTO a_status, k_reg, a_name
        FROM public.athletes a JOIN public.klub k ON k.id = a.klub_id WHERE a.id = NEW.athlete_id;
        IF a_status IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Atlet % berstatus Nonaktif dan tidak bisa didaftarkan ke delegasi.', a_name; END IF;
        IF NOT COALESCE(k_reg, false) THEN RAISE EXCEPTION 'Klub atlet % belum berstatus terdaftar di FONI DKI Jakarta.', a_name; END IF;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
DROP TRIGGER IF EXISTS trg_delegation_athlete_lock ON public.delegation_athletes;
CREATE TRIGGER trg_delegation_athlete_lock BEFORE INSERT OR UPDATE OR DELETE ON public.delegation_athletes
    FOR EACH ROW EXECUTE FUNCTION public.trg_delegation_athlete_lock();
