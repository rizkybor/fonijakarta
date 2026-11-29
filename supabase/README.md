# Supabase: migrasi & setup CMS

## Struktur

- `migrations/` — migrasi bertimestamp, **idempotent** (aman dijalankan ulang), jalankan berurutan.
- `seed_legacy/` — skrip pembuatan tabel + seed awal (berisi `DELETE`, **jangan** dijalankan ulang di produksi).

## Menjalankan migrasi fase 0

Supabase CLI belum dipakai di proyek ini, jadi jalankan manual lewat **Dashboard → SQL Editor**, satu file per query, urut:

| Urutan | File | Isi |
|---|---|---|
| 1 | `20261129000100_admin_users.sql` | Tabel `admin_users` + fungsi `is_admin()` |
| 2 | `20261129000200_write_policies.sql` | Policy INSERT/UPDATE/DELETE admin di 6 tabel konten |
| 3 | `20261129000300_updated_at.sql` | Kolom `updated_at` + trigger |
| 4 | `20261129000400_berita_is_published.sql` | Status draft berita |
| 5 | `20261129000500_events_schema.sql` | `registration_link`, `organizer`, `starts_at`, `ends_at`, backfill tanggal |
| 6 | `20261129000600_storage_media.sql` | Bucket `media` + policy storage |
| 7 | `20261129000700_pengurus_partners.sql` | Tabel `pengurus` & `partners` + seed dari data lama, izinkan SVG di bucket |

Atau sekaligus via psql (connection string ada di Dashboard → Project Settings → Database):

```bash
for f in supabase/migrations/2026*.sql; do
  psql "$POSTGRES_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

**Urutan deploy:** jalankan migrasi dulu, baru deploy frontend. Halaman berita memfilter `is_published = true`, dan halaman Profil, beranda, serta sidebar Berita membaca tabel `pengurus`/`partners`; tanpa migrasi 7 bagian itu tampil kosong.

## Setelah migrasi

1. **Verifikasi backfill tanggal events:**
   ```sql
   SELECT title, date, starts_at, ends_at, is_past FROM public.events ORDER BY starts_at;
   ```
   Baris dengan `starts_at` NULL berarti format `date`-nya tidak dikenali; isi manual.

2. **Matikan signup publik:** Dashboard → Authentication → Providers → Email → nonaktifkan *Allow new users to sign up*.

3. **Buat admin pertama:** Dashboard → Authentication → Users → *Invite user* (atau *Add user*). Lalu daftarkan sebagai admin:
   ```sql
   INSERT INTO public.admin_users (user_id)
   SELECT id FROM auth.users WHERE email = 'email-admin@contoh.id';
   ```

4. **Pindahkan gambar peta ke Storage** (saat ini `galeripeta.image` menunjuk path lokal `src/assets/maps/...`):
   upload file ke bucket `media`, folder `maps/`, lalu
   ```sql
   UPDATE public.galeripeta
   SET image = 'https://<project-ref>.supabase.co/storage/v1/object/public/media/maps/<nama-file>.png'
   WHERE id = '<id>';
   ```

## Konvensi migrasi berikutnya

Nama file `YYYYMMDDHHMMSS_deskripsi.sql`, selalu idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, dst), tanpa seed data produksi.
