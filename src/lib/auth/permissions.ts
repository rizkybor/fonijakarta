import type { Role } from "./roles";

/**
 * Katalog hak akses. Kunci harus sama dengan seed di migrasi 1800/5300/5800/6100 (role_permissions).
 * Superadmin selalu memiliki semua hak. Hak akun.manage & peran.manage hanya bisa diubah superadmin.
 */
export type PermissionKey =
  | "berita.manage" | "events.manage" | "peta.manage" | "beranda.manage" | "menu.manage" | "galeri.manage"
  | "atlet.view" | "klub.manage" | "sdm.manage" | "persetujuan.review" | "pengajuan.review" | "akun_klub.review" | "laporan.review" | "delegasi.view" | "delegasi.manage" | "sistem_poin.manage"
  | "pengurus.manage" | "partner.manage" | "pengumuman.manage" | "arsip.manage" | "kas.manage" | "surat.manage"
  | "akun.manage" | "peran.manage" | "peserta.manage" | "registrasi.checkin" | "events.own" | "events.review" | "events.results" | "events.register"
  | "aktivitas.view" | "penyimpanan.view";

export type Permission = { key: PermissionKey; label: string; group: string; description: string; href: string };

export const PERMISSIONS: Permission[] = [
  { group: "Konten", key: "beranda.manage", label: "Tampilan situs", href: "/admin/beranda", description: "Mengatur bagian utama beranda (video atau slide gambar) dan wilayah yang tampil di Galeri peta serta Keanggotaan." },
  { group: "Pengaturan situs", key: "menu.manage", label: "Menu situs & maintenance", href: "/admin/menu", description: "Mengaktifkan mode maintenance (situs publik ditutup sementara) serta mengaktifkan dan menonaktifkan menu di situs publik (Profil, Berita, Event, Galeri, Galeri Peta, Keanggotaan, Hubungi Kami). Menu nonaktif hilang dari navigasi dan halamannya tidak bisa dibuka." },
  { group: "Konten", key: "berita.manage", label: "Berita", href: "/admin/berita", description: "Menulis, mengubah, dan menghapus berita situs." },
  { group: "Konten", key: "events.manage", label: "Events & dokumen", href: "/admin/events", description: "Mengelola agenda event, dokumen internal, dan hasil lomba yang tampil di situs." },
  { group: "Konten", key: "events.own", label: "Event sendiri", href: "/admin/events", description: "Pengurus Cabang/Klub membuat dan mengelola event milik sendiri, termasuk peserta & registrasi ulang. Event tayang di situs setelah disetujui." },
  { group: "Konten", key: "events.results", label: "Hasil & sertifikat event sendiri", href: "/admin/peserta", description: "Penyelenggara (Pengurus Cabang/Klub) mengisi hasil lomba, menerbitkan hasil ke situs, dan mengunduh sertifikat untuk event miliknya. Butuh hak Event sendiri. Sistem poin tetap diatur Pengurus Provinsi." },
  { group: "Konten", key: "events.review", label: "Persetujuan event", href: "/admin/events?approval=pending", description: "Menyetujui atau menolak event yang diajukan: event klub (Pengurus Cabang wilayahnya atau Provinsi) dan event cabang (Provinsi). Cukup satu kali persetujuan." },
  { group: "Konten", key: "galeri.manage", label: "Galeri kegiatan", href: "/admin/galeri", description: "Mengelola album foto kegiatan (kejuaraan, latihan, workshop, mini event, lainnya) dan menandai album prestasi." },
  { group: "Konten", key: "peta.manage", label: "Galeri peta", href: "/admin/peta", description: "Mengelola peta orienteering. Pengurus Cabang terbatas pada wilayahnya." },
  { group: "Keanggotaan", key: "atlet.view", label: "Rekap atlet", href: "/admin/atlet", description: "Melihat rekap dan detail atlet sesuai cakupan: provinsi semua, cabang wilayahnya, klub atletnya sendiri." },
  { group: "Keanggotaan", key: "klub.manage", label: "Klub & atlet", href: "/admin/klub", description: "Menambah dan mengubah klub, atlet, foto, serta poin. Pengurus Cabang terbatas pada wilayahnya." },
  { group: "Keanggotaan", key: "sdm.manage", label: "Tenaga ahli", href: "/admin/sdm", description: "Mengelola tenaga ahli (tersertifikasi maupun belum) beserta dokumen sertifikatnya. Pengurus Cabang terbatas pada wilayahnya." },
  { group: "Keanggotaan", key: "persetujuan.review", label: "Persetujuan atlet", href: "/admin/persetujuan", description: "Menyetujui atau menolak pengajuan data atlet dari akun klub." },
  { group: "Keanggotaan", key: "pengajuan.review", label: "Tinjau pengajuan", href: "/admin/pengajuan", description: "Meninjau pengajuan umum (kegiatan, peta, sertifikasi) sesuai cakupan." },
  { group: "Keanggotaan", key: "akun_klub.review", label: "Setujui akun klub", href: "/admin/pengajuan", description: "Menyetujui permohonan akun Pengurus Klub dari cabang; saat disetujui, akunnya langsung dibuat." },
  { group: "Keanggotaan", key: "laporan.review", label: "Tinjau laporan", href: "/admin/laporan", description: "Menerima atau meminta revisi laporan Pengurus Cabang (provinsi). Laporan tingkat klub menjadi tanggung jawab cabang." },
  { group: "Keanggotaan", key: "delegasi.view", label: "Lihat delegasi", href: "/admin/delegasi", description: "Melihat kontingen dan hasil delegasi FONI DKI Jakarta." },
  { group: "Keanggotaan", key: "delegasi.manage", label: "Kelola delegasi", href: "/admin/delegasi", description: "Membuat delegasi, menyusun kategori, memilih atlet, dan mencatat hasil." },
  { group: "Keanggotaan", key: "peserta.manage", label: "Peserta event", href: "/admin/peserta", description: "Mengelola daftar peserta per event: tambah, impor, kelas otomatis, nomor dada, rekap, dan ekspor. Pengurus Cabang hanya peserta dari klub di wilayahnya." },
  { group: "Keanggotaan", key: "events.register", label: "Daftar event (klub)", href: "/admin/daftar-event", description: "Pengurus Klub mendaftarkan atlet klubnya ke event yang membuka pendaftaran (menu Daftar event), mengunggah bukti bayar, serta melihat hasil dan mengunduh sertifikat atletnya." },
  { group: "Keanggotaan", key: "registrasi.checkin", label: "Registrasi ulang", href: "/admin/peserta", description: "Membuka layar registrasi ulang di hari acara dan menandai peserta hadir. Layar ini hanya menampilkan nama, klub/asal, kelas, dan nomor dada (tanpa WA dan tahun lahir)." },
  { group: "Keanggotaan", key: "sistem_poin.manage", label: "Sistem poin", href: "/admin/sistem-poin", description: "Mengaktifkan, menonaktifkan, dan menambah sistem poin atlet." },
  { group: "Organisasi", key: "pengurus.manage", label: "Pengurus", href: "/admin/pengurus", description: "Mengubah struktur kepengurusan di halaman Profil." },
  { group: "Organisasi", key: "partner.manage", label: "Mitra & sponsor", href: "/admin/partner", description: "Mengelola logo pendukung dan sponsor." },
  { group: "Organisasi", key: "pengumuman.manage", label: "Pengumuman", href: "/admin/pengumuman", description: "Mengirim banner pengumuman ke dashboard pengguna." },
  { group: "Organisasi", key: "kas.manage", label: "Kas Pengprov (buku kas)", href: "/admin/bendahara", description: "Mencatat pemasukan dan pengeluaran kas beserta bukti; tersinkron dua arah dengan spreadsheet Buku Kas FONI DKI." },
  { group: "Organisasi", key: "surat.manage", label: "Surat", href: "/admin/surat", description: "Mengelola daftar surat internal, eksternal, dan lainnya beserta berkasnya; tersinkron dua arah dengan spreadsheet Surat-surat FONI DKI." },
  { group: "Organisasi", key: "arsip.manage", label: "Arsip", href: "/admin/arsip", description: "Menyimpan dan mengelola dokumen arsip FONI DKI Jakarta." },
  { group: "Organisasi", key: "akun.manage", label: "Akun", href: "/admin/akun", description: "Membuat akun, menetapkan peran, mereset sandi, mencabut, dan menghapus akun (kecuali superadmin). Pengurus Cabang hanya untuk akun Pengurus Klub di wilayahnya (buat, reset sandi, cabut, hapus; tanpa ubah peran). Hanya superadmin yang bisa mengubah hak ini." },
  { group: "Organisasi", key: "peran.manage", label: "Peran & hak", href: "/admin/peran", description: "Mengatur hak setiap peran di matriks ini, kecuali hak Akun dan Peran & hak. Hanya untuk Pengurus Provinsi; hanya superadmin yang bisa mengubah hak ini." },
  { group: "Sistem", key: "aktivitas.view", label: "Riwayat aktivitas", href: "/admin/aktivitas", description: "Melihat catatan seluruh aktivitas akun." },
  { group: "Sistem", key: "penyimpanan.view", label: "Penyimpanan", href: "/admin/penyimpanan", description: "Melihat pemakaian storage per akun dan file terbesar." },
];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);
export const PERMISSION_GROUPS = Array.from(new Set(PERMISSIONS.map((p) => p.group)));

/** Peran yang haknya bisa diatur dari menu Peran & hak. */
export const CONFIGURABLE_ROLES = ["admin", "humas", "bendahara", "cabang", "klub"] as const satisfies readonly Role[];
export type ConfigurableRole = (typeof CONFIGURABLE_ROLES)[number];

/** Hak yang hanya bisa diubah superadmin (mencegah eskalasi hak lewat menu Peran & hak). */
export const SUPERADMIN_ONLY_KEYS: PermissionKey[] = ["akun.manage", "peran.manage"];

/** Kombinasi yang tidak berlaku (ditolak juga oleh set_permission di database). */
export const NOT_APPLICABLE: Partial<Record<ConfigurableRole, PermissionKey[]>> = {
  admin: ["events.own", "events.results", "events.register"],
  humas: ["events.own", "events.results", "events.register"],
  bendahara: ["events.own", "events.results", "events.register"],
  cabang: ["peran.manage", "events.manage", "events.register"],
  klub: ["akun.manage", "peran.manage", "peserta.manage", "registrasi.checkin", "events.review", "events.manage"],
};

export const isPermissionKey = (v: string): v is PermissionKey => (PERMISSION_KEYS as string[]).includes(v);

/**
 * Bawaan sistem (sama dengan seed migrasi 1800 s.d. 6100). Dipakai tombol "Kembalikan bawaan".
 * Fitur event baru (Event sendiri, Persetujuan event, Hasil & sertifikat event sendiri, Daftar event, Peserta event,
 * Registrasi ulang) bawaannya hanya aktif untuk Pengurus Provinsi; untuk Cabang & Klub dinyalakan manual oleh Pengprov.
 */
export const DEFAULT_PERMISSIONS: Record<ConfigurableRole, PermissionKey[]> = {
  admin: ["beranda.manage", "menu.manage", "berita.manage", "events.manage", "galeri.manage", "peta.manage", "atlet.view", "klub.manage", "sdm.manage", "persetujuan.review", "pengajuan.review", "akun_klub.review", "laporan.review", "delegasi.view", "delegasi.manage", "sistem_poin.manage", "surat.manage", "arsip.manage", "kas.manage", "pengurus.manage", "partner.manage", "pengumuman.manage", "akun.manage", "peran.manage", "peserta.manage", "registrasi.checkin", "events.review"],
  humas: ["beranda.manage", "berita.manage", "events.manage", "galeri.manage", "partner.manage", "pengumuman.manage", "delegasi.view"],
  bendahara: ["kas.manage"],
  cabang: ["peta.manage", "atlet.view", "klub.manage", "sdm.manage", "persetujuan.review", "pengajuan.review", "laporan.review", "delegasi.view", "akun.manage"],
  klub: ["atlet.view", "delegasi.view"],
};

/** Hak tetap per peran yang tidak bisa diubah (ditampilkan sebagai keterangan). */
export const FIXED_RIGHTS: Record<Role, string[]> = {
  superadmin: ["Semua hak di bawah ini", "Satu-satunya yang bisa mengubah hak Akun dan Peran & hak", "Akun superadmin hanya bisa diubah superadmin"],
  admin: ["Dashboard provinsi", "Mengirim laporan ke Pusat"],
  humas: ["Dashboard konten", "Hanya konten publik dan komunikasi; tanpa akses data keanggotaan"],
  bendahara: ["Buku kas (menu Kas Pengprov) beserta bukti dan sinkron spreadsheet", "Tanpa akses konten situs maupun data keanggotaan"],
  cabang: ["Dashboard wilayah", "Mengajukan pengajuan & laporan ke Provinsi", "Semua hak kelola dibatasi ke wilayahnya", "Menu Akun: hanya akun Pengurus Klub di wilayahnya (buat, reset sandi, cabut, hapus; tanpa ubah peran)"],
  klub: ["Klub saya (data klub & atlet sendiri)", "Mengajukan perubahan atlet dan pengajuan ke Cabang"],
};
