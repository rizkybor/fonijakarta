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
| 8 | `20261129000800_roles_and_approvals.sql` | Level akun (superadmin/admin/cabang/klub), policy per wilayah, tabel `change_requests`, fungsi tinjau & kelola akun |
| 9 | `20261129000900_my_admin_profile.sql` | RPC `my_admin_profile()`: profil peran + jumlah pengajuan dalam satu panggilan (performa admin) |
| 10 | `20261129001000_storage_hardening.sql` | Policy Storage: hanya `folder/uuid.ext` berekstensi gambar yang boleh diunggah |
| 11 | `20261129001100_point_systems.sql` | Tabel `point_systems` & `athlete_points` (NRE/WRE dapat dinonaktifkan, sistem baru dapat ditambah), migrasi nilai lama, review_change_request pakai `payload.points` |
| 12 | `20261129001200_submissions_notifications.sql` | Pengajuan umum (`submissions`, `submission_files`), bucket privat `dokumen` 1,5 MB/file, `notifications` + trigger notifikasi, `review_submission()` |
| 13 | `20261129001300_klub_logo_banner.sql` | Kolom `klub.logo` & `klub.banner`; `review_change_request` menerapkan logo/banner dari pengajuan klub |
| 14 | `20261129001400_athlete_photo.sql` | Kolom `athletes.photo`; pengajuan atlet membawa foto; avatar default `/image/avatar-default.svg` |
| 15 | `20261129001500_event_documents_delegations.sql` | `event_documents` (dokumen event, bucket dokumen `events/`), `delegations` + kategori + atlet + hasil, notifikasi ke cabang/klub, akses baca cabang/klub |
| 16 | `20261129001600_reports_archives.sql` | `reports` berjenjang (klub→cabang→provinsi→pusat) + `report_files`, `review_report()`, notifikasi; `archives` + `archive_files` khusus provinsi; `my_admin_profile` tambah `report_count` |
| 17 | `20261129001700_activity_announcements_storage.sql` | `activity_log` + trigger audit di semua tabel inti, `log_activity()` (login/logout), `announcements` (banner dashboard per peran/jadwal), `storage_usage()` & `storage_largest()` untuk superadmin |
| 18 | `20261130001800_role_permissions.sql` | `role_permissions` (hak per peran, diatur superadmin di `/admin/peran`), `has_permission(key)`, `set_permission()`, `my_admin_profile()` mengembalikan `permissions`; policy tulis modul & storage diganti ke `has_permission(...)`, tabel berwilayah tetap dibatasi `my_region()` untuk cabang |
| 19 | `20261130001900_athlete_profiles_recap.sql` | `athletes.status`, `athlete_profiles` (data pribadi, RLS berjenjang via `can_view_athlete()`), view `athlete_recap` untuk `/admin/atlet`, hak `atlet.view`, `review_change_request` menerapkan photo/status/profile, klub membaca riwayat delegasi atletnya; perbaikan `can_edit_athlete` (cabang terbatas wilayah) |
| 20 | `20261130002000_audit_tracking_idcard.sql` | `created_by`/`updated_by` + trigger `set_audit()` di semua tabel inti, view `account_labels`, `status_history` + trigger pelacakan (change_requests/submissions/reports), `member_no` atlet (FDKI-A-xxxxx) & SDM (FDKI-S-xxxxx) + `sdm.photo` untuk kartu FIDI (FONI DKI Identity), `athlete_recap` dibuat ulang |
| 21 | `20261130002100_fidi_member_no.sql` | Penomoran FIDI: `FIDI-<A\|S>-<kode wilayah>-<5 digit>` (P/U/B/S/T/K) dengan `member_counters` per jenis & wilayah, `region_code()`, `next_member_no()`; nomor FDKI lama dibuat ulang |
| 22 | `20261130002200_account_labels_fn.sql` | View `account_labels` (SECURITY DEFINER view, ditandai Advisor) diganti fungsi `account_labels(uuid[])` SECURITY DEFINER untuk akun login; `athlete_recap` dipastikan `security_invoker` |
| 23 | `20261130002300_club_account_requests.sql` | Jenis pengajuan `club_account` (cabang → provinsi), `klub_account_list()` (klub yang sudah punya akun, berjenjang), `create_klub_account_role()` (hak `akun_klub.review`), hak baru `akun_klub.review` (bawaan admin) |
| 24 | `20261130002400_cabang_owner_only.sql` | `owns_row()`; policy tulis klub/athletes/sdm/galeripeta dipecah INSERT vs UPDATE/DELETE: cabang hanya boleh mengubah/menghapus baris yang `created_by`-nya miliknya (provinsi bebas); `can_edit_athlete` ikut kepemilikan atlet |
| 25 | `20261130002500_one_account_per_region.sql` | Satu akun Pengurus Cabang per wilayah (index unik parsial) + pesan jelas di `assign_admin_role`; satu akun per klub sudah dijaga sejak 0800 |
| 26 | `20261130002600_reports_no_klub.sql` | Laporan tidak lagi untuk akun klub: policy `rpt: buat` dan unggah lampiran laporan tanpa peran klub (alur: cabang → provinsi → pusat) |
| 27 | `20261130002700_site_settings_hero.sql` | `site_settings` (kunci `hero`: youtube / video / images), hak `beranda.manage` (bawaan admin), bucket `video` (80 MB, mp4/webm) folder beranda/, folder media/beranda untuk gambar hero |
| 28 | `20261130002800_event_results.sql` | `event_results` (hasil lomba publik per event, label kategori, urutan) + bucket publik `hasil` (2 MB/berkas: PDF, gambar, CSV, XLS/XLSX), tulis dengan hak `events.manage` |
| 29 | `20261130002900_klub_profile_officers.sql` | Profil klub opsional (berdiri, alamat sekretariat, kontak, email, media sosial, situs) dan susunan pengurus (periode, ketua/sekretaris/bendahara) di `klub`; nomor WhatsApp pengurus di `klub_private` (berjenjang); `apply_klub_profile()` untuk pengajuan akun klub |
| 30 | `20261130003000_sdm_klub_link.sql` | `sdm_tersertifikasi.klub_id` (tautan opsional ke klub di sistem, isi awal dari nama yang cocok), nama klub SDM tersinkron saat klub berganti nama |
| 31 | `20261130003100_tenaga_ahli.sql` | Tenaga ahli: `certified` (bawaan true untuk data lama), `doc_folder`, tabel `sdm_documents` (dokumen sertifikat privat, folder `sdm/` di bucket dokumen, maks 1,5 MB/berkas) dengan akses berjenjang |
| 32 | `20261201003200_athlete_iof_id.sql` | Atlet: `iof_id` opsional (angka, unik, publik; tautan ke IOF World Ranking), ikut di `athlete_recap` dan persetujuan pengajuan atlet dari akun klub |
| 33 | `20261201003300_peta_mappers.sql` | Peta: riwayat mapper `mappers` (pembuat pertama + pembaruan berulang dengan tanggal), `latest_year` otomatis (trigger) untuk status Peta terbaru / Peta lama; status lama Aktif/Perlu pembaruan tidak dipakai lagi |
| 34 | `20261201003400_activity_log_delete.sql` | Superadmin dapat menghapus riwayat aktivitas: satuan/terpilih (`delete_activity`) atau rentang tanggal WIB opsional per aksi/modul (`delete_activity_range`); setiap penghapusan tercatat dan catatannya tidak bisa ikut dihapus |
| 35 | `20261201003500_galeri.sql` | Galeri kegiatan: tabel `galeri_kegiatan` (album per kegiatan: kejuaraan/latihan/workshop/mini event/lainnya, tanda prestasi + capaian, foto JSONB di bucket media/galeri), baca publik untuk yang diterbitkan, kelola lewat hak `galeri.manage` (bawaan admin) |
| 36 | `20261201003600_galeri_storage.sql` | Izin unggah/hapus foto galeri di bucket `media` folder `galeri/` (hak `galeri.manage`) |
| 37 | `20261201003700_kalender.sql` | Kalender kegiatan di /events: tabel `kalender_kegiatan` (agenda per jenis, tanggal/jam), pengaturan `site_settings.kalender`; kelola lewat hak `events.manage` |
| 38 | `20261201003800_berita_image_credit.sql` | Berita: `image_credit` dan `image_credit_url` (sumber gambar utama, opsional); kredit gambar di isi berita disimpan di HTML konten |
| 39 | `20261202003900_berita_meta_description.sql` | Berita: `meta_description` opsional (maks 300) untuk mesin pencari & pratinjau tautan; bawaan memakai ringkasan |
| 40 | `20261205004000_role_humas.sql` | Peran baru **humas** (Humas Pengurus Provinsi): constraint peran, hak bawaan di `role_permissions` (tampilan situs, berita, events & kalender, galeri, mitra & sponsor, pengumuman, lihat delegasi), `set_permission()` menerima humas, policy storage hapus/ubah mengikuti hak modul, penerima pengumuman mencakup humas |
| 41 | `20261205004100_menu_situs.sql` | Menu situs publik: `site_settings` kunci `menu` (aktif/nonaktif per menu), hak baru `menu.manage` (bawaan Admin Provinsi; Humas/Cabang/Klub tidak), policy `beranda.manage` tidak lagi boleh menulis kunci `menu` |
| 42 | `20261205004200_maintenance.sql` | Mode maintenance: `site_settings` kunci `maintenance` (aktif, judul, pesan, perkiraan selesai), ditulis dengan hak `menu.manage`; policy `beranda.manage` dikecualikan dari kunci `menu` & `maintenance` |
| 43 | `20261207004300_bendahara.sql` | Bendahara: `kas_transactions` + `kas_files` (bukti di bucket `dokumen` folder `kas/`), hak baru `kas.manage` (bawaan Admin Provinsi), status sinkron Google Sheets di `site_settings.kas_sync`. Sinkron dua arah dengan spreadsheet butuh env akun layanan Google (lihat .env.example) |
| 44 | `20261207004400_role_bendahara.sql` | Peran baru **bendahara** (Bendahara Pengurus Provinsi): hanya hak `kas.manage`; akses menu Bendahara kini hanya Superadmin & Bendahara (hak Admin Provinsi dicabut); `set_permission()` menerima bendahara |
| 45 | `20261207004500_klub_account_guard.sql` | Pengaman: persetujuan akun Pengurus Klub (`create_klub_account_role`) tidak lagi bisa mengubah peran email yang sudah dimiliki akun lain (mis. Bendahara/Admin); hanya untuk email tanpa peran |
| 46 | `20261207004600_kas_nota_url.sql` | Buku kas: kolom `nota_url` untuk tautan nota/bukti dari spreadsheet (hyperlink/chip Drive) agar tautan tidak hilang saat sinkron |
| 47 | `20261207004700_surat.sql` | Daftar Surat (terpisah dari Arsip): `surat` + `surat_files` (bucket `dokumen` folder `surat/`), hak baru `surat.manage` (bawaan Admin Provinsi), status sinkron dua arah Google Sheets di `site_settings.surat_sync` |
| 48 | `20261207004800_event_contacts.sql` | Kontak informasi event: kolom `events.contacts` (JSONB array `{label, value}`, maks 5), tampil di halaman event publik; nomor HP menjadi tautan WhatsApp |
| 49 | `20261207004900_event_description.sql` | Deskripsi event: kolom `events.description` (teks, maks 5000 karakter; sudah ada di prod, diresmikan), tampil di halaman event publik |
| 50 | `20261207005000_event_show_in_calendar.sql` | Pengaturan per event: kolom `events.show_in_calendar` (bawaan true); bila false event tidak dimasukkan ke Kalender Kegiatan di /events |
| 51 | `20261207005100_kalender_event_link.sql` | Agenda Kalender bisa dikaitkan ke event: kolom `kalender_kegiatan.event_id` (FK ke events, ON DELETE SET NULL, unik); event yang sudah punya agenda terbit tidak tampil dua kali di kalender |
| 52 | `20261207005200_integration_tokens.sql` | Token integrasi (Instagram): tabel `integration_tokens` privat (RLS tanpa policy, hanya service role); diperpanjang otomatis oleh cron `/api/cron/instagram` |
| 53 | `20261208005300_akun_peran_delegasi.sql` | Hak baru `akun.manage` & `peran.manage`: Admin Provinsi mendapat seluruh menu Organisasi (Surat, Arsip, Kas Pengprov, Pengurus, Mitra & sponsor, Pengumuman, Akun, Peran & hak); Pengurus Cabang mendapat menu Akun terbatas akun klub di wilayahnya (`can_manage_account`, `list_admin_accounts`). Akun superadmin & hak akun/peran hanya bisa diubah superadmin |
| 54 | `20261208005400_akun_klub_oleh_cabang.sql` | Pengurus Cabang (hak `akun.manage`) bisa membuat, mereset sandi, mencabut, dan menghapus akun Pengurus Klub HANYA untuk klub di wilayahnya; tidak bisa mengubah peran (hanya email yang belum punya peran). `assign_admin_role` & `remove_admin_role` diperbarui. Butuh migrasi 53 |
| 55 | `20261208005500_event_participants.sql` | Peserta event & registrasi ulang: kolom `events.owner_level/owner_region/owner_klub_id/registration_mode`, tabel `event_participants` (peserta klub, sekolah/instansi/komunitas/perorangan; catatan belum terdaftar atlet/FIDI; nomor dada; kode tiket; status hadir), hak `peserta.manage` & `registrasi.checkin` (Admin & Cabang), `can_manage_participant`, RPC `checkin_list` & `checkin_set` (registrasi ulang tanpa data diri). Butuh migrasi 53 |
| 56 | `20261208005600_event_tickets.sql` | Tiket peserta (Fase 2): kolom `event_participants.ticket_sent_at` & `ticket_sent_to` untuk mencatat pengiriman tiket QR ke email klub. Butuh migrasi 55 |
| 57 | `20261208005700_event_payments.sql` | Event berbayar: `events.is_paid/fee_amount/payment_info/onsite_payment`; pembayaran peserta (`payment_status` unpaid/paid/waived, `fee_amount` khusus, `paid_amount/paid_at/payment_method/payment_ref/paid_by`); `checkin_list` mengembalikan status bayar & tagihan; RPC `checkin_pay` mencatat pembayaran di meja registrasi ulang (tidak dobel). Butuh migrasi 55 |
| 58 | `20261208005800_event_ownership_approval.sql` | Event milik Pengurus Cabang/Klub (Fase 3): `events.approval_status` (draft/pending/approved/rejected; event lama = approved), `submitted_at/reviewed_at/reviewed_by/review_note`; hak `events.own` (Cabang & Klub) dan `events.review` (Admin & Cabang); persetujuan satu tingkat lewat RPC `review_event` + notifikasi; publik hanya melihat event approved; trigger mengunci pemilik & mengajukan ulang bila isi inti event tayang diubah; penyelenggara mengelola peserta & registrasi ulang event miliknya. Butuh migrasi 55 & 57. **Jalankan sebelum deploy kode Fase 3** |
| 59 | `20261208005900_event_registration.sql` | Pendaftaran event mandiri (Fase 4a): `events.registration_deadline/quota`; status peserta `pending` (menunggu konfirmasi) & `rejected`; kolom `email/payment_proof/review_note/reviewed_at/reviewed_by`; RPC `klub_register`, `klub_registrations`, `klub_cancel_registration`, `klub_attach_proof` (akun klub), `public_register` (hanya service role, batas 10/jam per IP via `public_registration_log`), `review_participants` (terima/tolak + notifikasi klub); registrasi ulang mengabaikan pendaftaran pending/ditolak. Bukti bayar di bucket `dokumen` folder `pendaftaran/<event>/` (diunggah server). Butuh migrasi 58 |
| 60 | `20261208006000_event_results_certificates.sql` | Hasil lomba, poin & sertifikat (Fase 4b, opsional per event): `events.certificate_mode/certificate_top/cert_signers/point_system_ids/results_published_at`; peserta `rank/result_time/result_status/points/points_applied/cert_code`; kolom hasil hanya lewat RPC `save_event_results`, `publish_event_results`, `unpublish_event_results` (poin diterapkan ke `athlete_points` sebagai selisih; hapus peserta mengurangi poinnya); sistem poin hanya dipilih Pengprov; publik `event_results_public` & `certificate_public` (/sertifikat/<kode>); `klub_registrations` + hasil & kode sertifikat. Tanda tangan di bucket `dokumen` folder `ttd/`. Butuh migrasi 59 |
| 61 | `20261208006100_event_feature_permissions.sql` | Hak baru yang bisa diaktifkan/nonaktifkan Pengprov di Peran & hak: `events.register` (klub: menu Daftar event, bukti bayar, hasil & sertifikat atlet; dicek di `klub_register/klub_cancel_registration/klub_attach_proof/klub_registrations`) dan `events.results` (cabang/klub: hasil & sertifikat event sendiri; dicek di `can_manage_results`). Bawaan: semua fitur event baru hanya aktif untuk Pengprov; untuk cabang (`events.own/review/results`, `peserta.manage`, `registrasi.checkin`) & klub (`events.own/results/register`) dinonaktifkan sekali saja (penanda di tabel privat `migration_markers`, jadi jalan ulang tidak menimpa pengaturan Pengprov); `set_permission` menolak kombinasi yang tidak berlaku. Butuh migrasi 6000 |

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

## Level akun (migrasi 8)

| Peran | Cakupan | Boleh |
|---|---|---|
| `superadmin` | Provinsi | Semua, termasuk kelola akun, struktur pengurus, mitra/sponsor |
| `admin` | Provinsi | Semua konten (berita, events, peta, klub, atlet, SDM) + persetujuan. Tidak bisa kelola akun, pengurus, mitra |
| `cabang` | Satu wilayah (`admin_users.region`) | Klub, atlet, SDM, peta di wilayahnya; meninjau pengajuan klub wilayahnya |
| `klub` | Satu klub (`admin_users.klub_id`, unik) | Melihat klub & atletnya; perubahan diajukan lewat `change_requests` dan diterapkan setelah disetujui cabang/provinsi |

Alur pengajuan klub: akun klub membuat baris `change_requests` (status `pending`) → cabang/provinsi memanggil
`review_change_request(id, approve, note)` → fungsi menerapkan payload ke `klub`/`athletes` dan mencatat peninjau.

Mendaftarkan akun cabang/klub: undang user di Dashboard (Authentication → Invite user), lalu di `/admin/akun`
(superadmin) tetapkan perannya. Atau lewat SQL:

```sql
SELECT public.assign_admin_role('cabang.jaksel@contoh.id', 'cabang', 'Jakarta Selatan');
SELECT public.assign_admin_role('klub@contoh.id', 'klub', NULL, '<klub_id>');
```

Dua akun Pengurus Provinsi (`superadmin@fonijakarta.com` → superadmin, `fonijakarta@gmail.com` → admin; email superadmin diganti menjadi `superadmin@fonijakarta.web.id` pada 7 Des 2026, user & perannya sama)
otomatis didaftarkan oleh migrasi 8 **jika** user-nya sudah ada di Auth saat migrasi dijalankan. Jika belum,
buat user-nya lalu jalankan `assign_admin_role` atau skrip `create-admin.mjs` dengan `ADMIN_ROLE`.

## Sistem poin (migrasi 11)

- `point_systems`: kode unik (`nre`, `wre`, atau buatan), nama kolom, `is_active`, urutan. Dikelola Superadmin/Admin di `/admin/sistem-poin`.
- `athlete_points`: nilai per atlet per sistem. Form atlet (admin & akun klub) dan tabel atlet (admin & situs) mengikuti sistem yang **aktif**.
- Menonaktifkan sistem menyembunyikan kolomnya di situs dan form tanpa menghapus nilai; menghapus sistem ikut menghapus nilainya.
- Kolom lama `athletes.nre` / `athletes.wre` tidak dipakai lagi (nilainya sudah dimigrasikan).
- **Jalankan migrasi 11 sebelum deploy** yang memuat fitur ini; halaman admin klub/atlet membutuhkan tabel ini.

## Pengajuan & notifikasi (migrasi 12)

**Alur berjenjang**: akun klub mengajukan ke Pengurus Cabang wilayah klubnya; akun cabang mengajukan ke Pengurus Provinsi.
Provinsi dapat melihat dan meninjau semua pengajuan. Status: `pending` → `approved` / `rejected` / `revision`
(pengaju memperbaiki lalu status kembali `pending`). Penolakan dan permintaan perbaikan wajib disertai catatan.

**Jenis & field** (kolom `data` jsonb, didefinisikan di `src/lib/validations/submission.ts`):
event/kegiatan, peta baru/pembaruan, sertifikasi SDM, umum/surat. Field umum: judul, uraian, prioritas, tenggat, lampiran.

**Lampiran**: bucket privat `dokumen`, path `pengajuan/<folder>/<uuid>.<ext>`, maks 1,5 MB/file (ditegakkan bucket), maks 8 file,
tipe PDF/JPG/PNG/WebP/DOC/DOCX/XLS/XLSX. Server memverifikasi daftar lampiran dengan melist folder di Storage.
Unduh lewat signed URL 1 jam; RLS Storage hanya mengizinkan pengaju dan peninjau.

**Notifikasi** (`notifications`, dibuat trigger): pengajuan baru/diajukan ulang → peninjau; keputusan → pengaju;
pengajuan data atlet (`change_requests`) → cabang; keputusannya → akun klub. Tampil di lonceng topbar dan `/admin/notifikasi`.
Email belum dikirim (perlu SMTP sendiri); bisa ditambahkan dengan Database Webhook/Edge Function membaca tabel `notifications`.
