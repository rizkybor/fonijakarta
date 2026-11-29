# FONI Pengprov DKI Jakarta

Situs resmi + SISDAT (Sistem Data) sebagai CMS admin. Next.js 16 (App Router), React 19, Tailwind 4, Supabase (Postgres, Auth, Storage).

## Menjalankan lokal

```bash
cp .env.example .env.local   # isi URL & anon key Supabase
npx -y pnpm@10 install
npx -y pnpm@10 dev           # http://localhost:3000
```

Catatan: perintah `pnpm` lewat corepack bisa gagal di Node 25; gunakan `npx -y pnpm@10 <perintah>`.

## SISDAT (CMS admin)

- URL: `/admin` (login di `/admin/login`). Area ini `noindex`.
- Modul: Berita, Events, Galeri Peta, Klub & Atlet (poin per sistem yang dapat dikonfigurasi), SDM Tersertifikasi, Persetujuan atlet, Pengajuan berjenjang (klub → cabang → provinsi) dengan lampiran & notifikasi, Pengurus, Mitra & Sponsor, Sistem Poin, Akun.
- Akses: hanya user yang ada di tabel `admin_users`, dengan empat level: superadmin, admin (provinsi), cabang (per wilayah), klub (satu akun per klub, perubahan lewat persetujuan). Rincian di `supabase/README.md`. Keamanan ditegakkan oleh RLS di database, bukan hanya UI.
- Membuat admin pertama: lihat `supabase/README.md` (Dashboard) atau jalankan
  `node --env-file=.env.local supabase/scripts/create-admin.mjs` setelah mengisi
  `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` di `.env.local`.
- Gambar diunggah ke bucket Storage `media` (folder `berita/`, `events/`, `maps/`).
- Perubahan dari admin langsung me-revalidate halaman publik terkait.

## Struktur

```
src/app/(site)/      halaman publik (navbar + footer)
src/app/(admin)/     area admin (/admin)
src/proxy.ts         refresh sesi Supabase + guard /admin/*
src/lib/auth/        requireAdmin() — dipanggil di tiap page & Server Action admin
src/lib/supabase/    klien server/browser/proxy
src/lib/validations/ skema zod per modul
src/components/admin/ komponen form & tabel admin
supabase/migrations/ migrasi SQL bertimestamp (idempotent)
supabase/seed_legacy/ skrip awal, jangan dijalankan di produksi
```

## Deploy (Vercel)

Env yang wajib ada: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
`SUPABASE_SERVICE_ROLE_KEY` (server-only) diperlukan agar superadmin bisa membuat akun dan mereset kata sandi dari `/admin/akun`;
tanpa itu fitur tersebut menampilkan pesan error, fitur lain tetap jalan. Jangan pernah memberi awalan `NEXT_PUBLIC_`.
Jalankan migrasi baru di Supabase **sebelum** deploy frontend yang bergantung padanya.

## Uji performa admin

Jalankan build + server produksi, lalu skrip berikut (login memakai `ADMIN_EMAIL`/`ADMIN_PASSWORD` di `.env.local`,
hanya GET, tidak mengubah data):

```bash
npx -y pnpm@10 build && npx -y pnpm@10 exec next start -p 3005 &
node --env-file=.env.local supabase/scripts/perf-admin.mjs
```

## Uji fitur Akun (ujung ke ujung)

Membuat akun percobaan di Supabase produksi (domain `fonijakarta.web.id`), menguji buat/edit/cabut/hapus/reset sandi
dan batasan wilayah, lalu menghapusnya kembali:

```bash
BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-akun.mjs
```

## Keamanan

- **Autentikasi & otorisasi**: sesi Supabase via cookie; setiap page dan Server Action admin memanggil `requireRole()`;
  database menegakkan ulang lewat RLS dan fungsi `SECURITY DEFINER` yang memeriksa peran. Service role key hanya di server.
- **Header HTTP** (`next.config.ts`): HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy,
  CSP dasar (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri`, `form-action 'self'`), tanpa `X-Powered-By`.
- **Input**: validasi zod di server untuk semua form; HTML berita disanitasi (`src/lib/sanitize.ts`) sebelum disimpan;
  pola pencarian dibersihkan dari karakter sintaks PostgREST; redirect `next` hanya path internal `/admin`.
- **Login**: pesan error generik, pembatas 5 percobaan gagal / 15 menit per email+IP di atas rate limit Supabase.
- **Storage**: bucket `media` hanya menerima nama file `folder/uuid.ext` dengan ekstensi gambar (migrasi 1000), maks 5 MB.
- **Dependensi**: `npx -y pnpm@10 audit --prod` harus bersih; jalankan berkala.

## Uji akses per peran & wilayah

Membuat akun percobaan (admin, cabang Jakarta Pusat, cabang Jakarta Selatan, klub), menguji 23 halaman admin per peran,
dashboard per peran, sidebar, cakupan wilayah, dan mutasi data lewat RLS, lalu menghapus akunnya:

```bash
BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-roles.mjs
```

Catatan: halaman yang ditolak dikirim sebagai 200 + redirect ter-stream (karena `loading.tsx`), bukan 307;
skrip mendeteksi tag `__next-page-redirect`. Konten halaman tidak pernah dirender untuk peran yang ditolak.

## Uji alur Pengajuan & notifikasi

```bash
BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-pengajuan.mjs
```

## Perintah

```bash
npx -y pnpm@10 exec tsc --noEmit   # type check
npx -y pnpm@10 lint                # eslint
npx -y pnpm@10 build               # build produksi
```
