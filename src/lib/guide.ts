import type { Role } from "@/lib/auth/roles";
import type { PermissionKey } from "@/lib/auth/permissions";

export type GuideStep = string;
export type GuideSection = {
  id: string;
  title: string;
  roles: Role[];
  /** Bila diisi, bagian tampil untuk akun yang memiliki salah satu hak ini (menggantikan `roles`). */
  perms?: PermissionKey[];
  href?: string;            // menu terkait
  summary: string;
  steps?: GuideStep[];      // langkah berurutan
  tips?: string[];          // catatan penting
};

export const ROLE_INTRO: Record<Role, { title: string; body: string }> = {
  superadmin: { title: "Superadmin, Pengurus Provinsi", body: "Akses penuh ke seluruh konten situs, keanggotaan, persetujuan, pengaturan organisasi, dan akun. Satu-satunya yang bisa memberi atau mencabut hak Akun dan Peran & hak, serta mengubah akun superadmin." },
  admin: { title: "Admin, Pengurus Provinsi", body: "Mengelola seluruh konten situs dan keanggotaan semua wilayah, meninjau pengajuan dari cabang, serta seluruh menu Organisasi: Surat, Arsip, Kas Pengprov, Pengurus, Mitra & sponsor, Pengumuman, Akun (semua akun kecuali superadmin), dan Peran & hak (kecuali hak Akun dan Peran & hak)." },
  humas: { title: "Humas, Pengurus Provinsi", body: "Mengelola komunikasi publik FONI DKI Jakarta: berita, events dan kalender kegiatan, galeri kegiatan, tampilan beranda, mitra & sponsor, serta pengumuman. Dapat melihat delegasi sebagai bahan berita hasil lomba. Tidak mengakses data keanggotaan (klub, atlet, tenaga ahli), persetujuan, laporan, arsip, maupun akun." },
  bendahara: { title: "Bendahara, Pengurus Provinsi", body: "Mengelola buku kas FONI DKI Jakarta: mencatat pemasukan dan pengeluaran, mengunggah bukti/nota, dan menjaga sinkron dua arah dengan spreadsheet TABLE KAS - FONI DKI. Akun ini hanya mengakses menu Kas Pengprov, tanpa konten situs maupun data keanggotaan." },
  cabang: { title: "Pengurus Cabang", body: "Mengelola klub, atlet (termasuk IOF ID), tenaga ahli, dan peta di wilayah Anda (mengubah dan menghapus hanya untuk data yang Anda buat sendiri). Meninjau pengajuan dari akun klub di wilayah Anda, mengajukan usulan dan laporan ke Pengurus Provinsi, serta mencetak kartu anggota FIDI untuk atlet dan tenaga ahli di wilayah Anda. Menu Akun untuk akun Pengurus Klub di wilayah Anda: membuat akun, mereset sandi, mencabut akses, dan menghapus akun (peran akun tidak bisa diubah). Menu Peserta event untuk peserta dari klub di wilayah Anda dan registrasi ulang di hari H." },
  klub: { title: "Pengurus Klub", body: "Melihat data klub dan atlet Anda, mengajukan perubahan profil klub (nama, logo, banner, kontak, susunan pengurus) dan data atlet termasuk IOF ID, mengirim pengajuan ke Pengurus Cabang, serta mencetak kartu anggota FIDI untuk atlet klub. Setiap perubahan data berlaku setelah disetujui. Laporan tingkat klub dirangkum oleh Pengurus Cabang." },
};

const ALL: Role[] = ["superadmin", "admin", "humas", "bendahara", "cabang", "klub"];
const PROV: Role[] = ["superadmin", "admin"];
const REGION: Role[] = ["superadmin", "admin", "cabang"];

export const GUIDE: GuideSection[] = [
  {
    id: "dashboard", title: "Dashboard", roles: REGION, href: "/admin",
    summary: "Ringkasan angka dan hal yang perlu ditindak. Kartu angka bisa diklik untuk membuka daftarnya.",
    tips: ["Peringatan kuning di atas berarti ada pengajuan yang menunggu Anda.", "Aksi cepat di kanan berisi tugas yang paling sering dilakukan."],
  },
  {
    id: "navigasi", title: "Navigasi umum", roles: ALL,
    summary: "Pola yang sama berlaku di semua menu: daftar di kiri, tombol tambah di kanan atas, klik baris untuk membuka.",
    steps: [
      "Gunakan kotak pencarian dan filter di atas tabel; daftar langsung menyaring tanpa menekan tombol.",
      "Klik di mana saja pada baris tabel untuk membuka halaman ubah. Tombol di ujung kanan baris untuk aksi lain.",
      "Gulir ke bawah untuk memuat data berikutnya secara otomatis.",
      "Tanda bintang merah pada label berarti wajib diisi. Pesan merah di bawah kolom menunjukkan apa yang perlu diperbaiki.",
      "Lonceng di kanan atas menampilkan notifikasi. Angka oranye adalah jumlah yang belum dibaca.",
    ],
  },
  {
    id: "beranda", title: "Tampilan beranda", roles: PROV, perms: ["beranda.manage"], href: "/admin/beranda",
    summary: "Mengatur bagian utama (hero) beranda situs: satu video YouTube, satu video unggahan (MP4/WebM maks 80 MB), atau 1–5 gambar yang berganti otomatis tiap 6 detik.",
    steps: ["Pilih jenis tampilan, lalu isi tautan YouTube, unggah video, atau tambah gambar (urutan daftar = urutan slide).", "Klik Simpan tampilan beranda; perubahan langsung tampil di situs."],
    tips: ["Video YouTube paling ringan; video unggahan memakai penyimpanan Supabase.", "Gambar disarankan lanskap 21:9, misalnya 2100×900 px, maks 5 MB per berkas."],
  },
  {
    id: "instagram", title: "Instagram di beranda", roles: PROV, perms: ["beranda.manage"], href: "/admin/beranda#instagram",
    summary: "Menampilkan jumlah pengikut, bio, dan postingan terbaru akun Instagram FONI DKI Jakarta di beranda. Data diperbarui otomatis tiap jam; token diperpanjang otomatis tiap minggu.",
    steps: [
      "Pastikan akun Instagram adalah akun Profesional (Bisnis atau Kreator): Instagram → Pengaturan → Jenis akun dan alat.",
      "Di developers.facebook.com buat aplikasi, tambahkan produk Instagram (API setup with Instagram login), lalu tambahkan akun Instagram FONI sebagai Instagram Tester dan terima undangannya di Instagram.",
      "Pada bagian Generate access tokens, klik Add account, login dengan akun Instagram FONI, lalu salin token.",
      "Bila token yang muncul diawali EAA… (login lewat Business Suite), isi juga kolom ID akun Instagram dengan angka di samping nama akun pada halaman API setup.",
      "Buka Tampilan beranda → Instagram di beranda, tempel token, klik Hubungkan. Atur judul dan jumlah postingan, lalu Simpan pengaturan.",
    ],
    tips: ["Token tidak pernah ditampilkan lagi setelah disimpan. Bila koneksi bermasalah, klik Segarkan data atau Ganti token.", "Bila akun belum terhubung atau data gagal dimuat, bagian Instagram otomatis disembunyikan dari beranda."],
  },
  {
    id: "wilayah", title: "Wilayah di situs", roles: PROV, perms: ["beranda.manage"], href: "/admin/wilayah",
    summary: "Memilih wilayah yang ditampilkan di halaman publik Galeri peta (/maps) dan Keanggotaan (/keanggotaan), masing-masing terpisah.",
    steps: ["Centang wilayah yang ingin ditampilkan pada tiap kolom; gunakan Semua atau Kosongkan untuk cepat.", "Klik Simpan wilayah tampil; halaman publik langsung diperbarui."],
    tips: ["Wilayah yang disembunyikan tidak menghapus data; peta, klub, atlet, dan SDM-nya tetap ada di SISDAT dan bisa ditampilkan lagi.", "Halaman detail klub dari wilayah yang disembunyikan juga tidak bisa dibuka publik."],
  },
  {
    id: "maintenance", title: "Mode maintenance", roles: PROV, perms: ["menu.manage"], href: "/admin/menu",
    summary: "Menutup sementara situs publik saat perbaikan. Pengunjung hanya melihat layar \"Situs sedang dalam perbaikan\"; SISDAT tetap berjalan seperti biasa.",
    steps: ["Buka Menu & maintenance, nyalakan sakelar Mode maintenance.", "Ubah judul dan pesan bila perlu, isi perkiraan selesai (opsional, WIB), lalu klik Simpan mode maintenance.", "Klik Pratinjau situs untuk melihat situs asli di peramban Anda (muncul pita kuning \"Mode pratinjau\"). Klik Lihat seperti publik atau Keluar pratinjau untuk kembali melihat layar perbaikan.", "Setelah selesai, matikan sakelar dan simpan; situs langsung terbuka kembali."],
    tips: ["Selama aktif, dashboard menampilkan peringatan agar mode ini tidak lupa dimatikan.", "Pratinjau hanya untuk akun Pengurus Provinsi (Superadmin, Admin, Humas) dan hanya berlaku di peramban yang dipakai.", "Mesin pencari diminta tidak mengindeks halaman selama maintenance.", "Halaman verifikasi kartu anggota juga ikut tertutup selama maintenance."],
  },
  {
    id: "menu-situs", title: "Menu situs", roles: PROV, perms: ["menu.manage"], href: "/admin/menu",
    summary: "Mengaktifkan atau menonaktifkan menu situs publik: Profil, Berita, Event, Galeri, Galeri Peta, Keanggotaan, dan Hubungi Kami. Beranda selalu aktif.",
    steps: ["Geser sakelar menu yang ingin ditampilkan atau disembunyikan.", "Klik Simpan menu situs; navigasi, footer, dan sitemap situs langsung diperbarui."],
    tips: ["Menu nonaktif hilang dari navigasi dan footer, dan halamannya (termasuk subhalaman seperti detail berita atau halaman klub) menampilkan \"tidak ditemukan\". Bagian terkait di beranda, misalnya Berita Terbaru atau Kegiatan Mendatang, ikut disembunyikan.", "Data tidak terhapus; aktifkan lagi kapan saja.", "Bawaan hanya Superadmin dan Admin Provinsi; hak ini bisa diatur di Peran & hak."],
  },
  {
    id: "berita", title: "Berita", roles: PROV, perms: ["berita.manage"], href: "/admin/berita",
    summary: "Artikel di halaman Berita situs. Mendukung draf, sorotan utama, dan editor teks kaya.",
    steps: [
      "Buka Berita, klik Tulis berita.",
      "Isi judul; slug (alamat URL) terbentuk otomatis dan bisa diubah sebelum disimpan.",
      "Tulis ringkasan (tampil di daftar berita) dan isi berita di editor. Meta description opsional untuk Google dan pratinjau WhatsApp (ideal 120–160 karakter); bila kosong, ringkasan dipakai.",
      "Unggah gambar utama (JPG, PNG, WebP, maks 5 MB), isi Sumber gambar dan Link sumber bila gambar bukan milik FONI DKI (opsional, tampil sebagai \"Sumber gambar: …\" di bawah gambar), lalu pilih kategori dan tanggal terbit.",
      "Untuk gambar di dalam isi berita, klik ikon gambar di editor: unggah satu atau beberapa gambar sekaligus (otomatis diperkecil) atau tempel URL, dan isi sumber serta link sumber bila perlu (opsional). Keterangan \"Sumber: …\" muncul di bawah setiap gambar dan tetap bisa diedit.",
      "Hilangkan centang Terbitkan untuk menyimpan sebagai draf; centang Sorotan utama agar tampil di bagian atas.",
      "Klik Simpan. Situs publik diperbarui seketika.",
    ],
    tips: ["Mengubah slug berita yang sudah terbit akan mengubah alamatnya; tautan lama tidak lagi berfungsi.", "Cantumkan sumber untuk gambar dari pihak lain agar tidak melanggar hak cipta; gunakan gambar milik sendiri atau yang diizinkan.", "Gambar yang disisipkan berurutan otomatis disusun menjadi galeri di halaman berita: landscape dan portrait berdampingan dalam baris yang rapi (di ponsel maks 2 per baris). Klik salah satu gambar di editor untuk memilih tata letak deretannya (Otomatis, Penuh, 2 kolom, 3 kolom) dan menggeser urutannya; gambar juga bisa ditarik ke posisi lain."],
  },
  {
    id: "events", title: "Events", roles: PROV, perms: ["events.manage"], href: "/admin/events",
    tips: ["Panel Hasil lomba di halaman ubah event: pilih kategori (mis. Sprint, Kelas Putri), unggah beberapa berkas sekaligus (PDF, gambar, CSV/Excel, maks 2 MB per berkas; gambar besar dikompres otomatis), lalu Simpan hasil. Berkas langsung tampil di halaman event situs dan event di daftar Kegiatan Sebelumnya diberi tanda Hasil tersedia.", "Panel Dokumen event tetap untuk dokumen internal (hanya Pengurus Provinsi)."],
    summary: "Jadwal kegiatan, kompetisi, dan workshop. Status lewat atau akan datang dihitung otomatis dari tanggal.",
    steps: [
      "Klik Tambah event, isi judul, tanggal mulai, dan tanggal selesai bila lebih dari satu hari.",
      "Pilih kategori (Event atau Workshop), tipe, lokasi, dan penyelenggara.",
      "Isi tautan pendaftaran dan set status Pendaftaran dibuka agar tombol daftar tampil di situs.",
      "Saat acara berjalan, set status Sedang berlangsung; setelah selesai, ubah menjadi Selesai.",
      "Di halaman ubah event, bagian Dokumen event menyimpan proposal, surat, hasil, dan dokumentasi (beberapa file sekaligus, maks 1,5 MB per file). Hanya Pengurus Provinsi yang bisa membukanya.",
    ],
  },
  {
    id: "events-penyelenggara", title: "Event klub & cabang (penyelenggara)", roles: ["cabang", "klub"], perms: ["events.own"], href: "/admin/events",
    summary: "Pengurus Klub dan Pengurus Cabang bisa membuat event sendiri. Event tampil di situs setelah disetujui satu kali: event klub oleh Pengurus Cabang wilayahnya atau Pengurus Provinsi; event cabang oleh Pengurus Provinsi.",
    steps: [
      "Buka Events → Tambah event. Penyelenggara otomatis terisi nama klub/cabang Anda.",
      "Pilih Jenis pendaftaran peserta: Internal klub (khusus event klub, hanya atlet klub Anda), Antar klub FONI, atau Terbuka untuk umum.",
      "Klik Ajukan persetujuan bila sudah siap, atau Simpan draf untuk dilanjutkan nanti. Penyetuju menerima notifikasi.",
      "Bila ditolak, baca catatan penyetuju di halaman event, perbaiki, lalu klik Ajukan ulang.",
      "Setelah disetujui, event tampil di situs. Mengubah judul, tanggal, lokasi, deskripsi, poster, penyelenggara, jenis pendaftaran, atau biaya membuat event kembali menunggu persetujuan; status, kontak, dan kalender bisa diubah langsung.",
      "Sebagai penyelenggara Anda mengelola peserta, tiket, dan registrasi ulang event Anda sendiri di menu Peserta event.",
    ],
    tips: ["Event yang belum disetujui (draf, menunggu, ditolak) bisa dihapus penyelenggara. Event yang sudah tayang hanya bisa dihapus Pengurus Provinsi."],
  },
  {
    id: "daftar-event", title: "Mendaftarkan atlet ke event", roles: ["klub"], perms: ["events.register"], href: "/admin/daftar-event",
    summary: "Pengurus Klub mendaftarkan atlet klubnya ke event yang sedang membuka pendaftaran. Pendaftaran dikonfirmasi oleh panitia event.",
    steps: [
      "Buka Daftar event, pilih event berlabel Pendaftaran dibuka, lalu klik Daftarkan atlet.",
      "Centang atlet, periksa kelas masing-masing (terisi otomatis dari data atlet atau usia), isi catatan bila perlu, lalu kirim.",
      "Event berbayar: lampirkan bukti transfer saat mendaftar atau menyusul lewat Kirim bukti bayar. Bisa juga bayar di tempat bila panitia mengizinkan.",
      "Status awal Menunggu konfirmasi. Anda menerima notifikasi saat panitia menerima atau menolak (beserta alasannya).",
      "Pendaftaran yang masih menunggu atau ditolak bisa dibatalkan. Setelah diterima, hubungi panitia untuk membatalkan.",
    ],
    tips: ["Event antar klub hanya untuk klub berstatus terdaftar. Atlet tanpa jenis kelamin atau berstatus tidak aktif tidak bisa dipilih: lengkapi datanya di Klub saya."],
  },
  {
    id: "konfirmasi-pendaftaran", title: "Konfirmasi pendaftaran peserta", roles: ["superadmin", "admin", "cabang", "klub"], perms: ["peserta.manage", "events.own"], href: "/admin/peserta",
    summary: "Pendaftaran dari klub dan formulir publik (event Terbuka untuk umum) masuk sebagai Menunggu konfirmasi dan belum ikut registrasi ulang.",
    steps: [
      "Atur di form event: status Pendaftaran dibuka, Batas pendaftaran dan Kuota (opsional). Event Terbuka untuk umum otomatis punya tombol Isi formulir pendaftaran di situs.",
      "Notifikasi masuk tiap ada pendaftaran. Buka Peserta event → event → panel Menunggu konfirmasi di atas daftar.",
      "Periksa data dan Bukti bayar, centang pendaftar, lalu klik Terima atau Tolak (alasan wajib).",
      "Klub menerima notifikasi. Pendaftar umum yang mengisi email menerima tiket ber-QR (diterima) atau alasan (ditolak).",
      "Setelah bukti bayar dicek, ubah kolom Pembayaran peserta menjadi Lunas.",
    ],
  },
  {
    id: "hasil-sertifikat", title: "Hasil lomba, poin & sertifikat", roles: ["superadmin", "admin", "cabang", "klub"], perms: ["events.manage", "peserta.manage", "events.results"], href: "/admin/peserta",
    summary: "Opsional per event. Di form event aktifkan Sertifikat juara (peringkat 1 sampai N per kelas) dan/atau Sertifikat peserta (peserta Hadir); judul, sebutan (mis. Juara atau Terbaik), dan kalimat masing-masing bisa diubah dan, khusus Pengurus Provinsi, sistem poin yang dihitung. Hasil diisi Pengurus Provinsi atau penyelenggara event.",
    steps: [
      "Form event → Sertifikat & poin: pilih jenis sertifikat, isi penanda tangan (nama, jabatan, gambar tanda tangan opsional), centang sistem poin bila event dihitung poin.",
      "Setelah acara: Peserta event → event → Hasil & sertifikat. Isi waktu (mm:ss), status (OK/DNF/DSQ/MP/DNS), dan poin; atau Tempel dari Excel.",
      "Klik Peringkat dari waktu untuk mengurutkan otomatis per kelas, periksa, lalu Simpan hasil.",
      "Punya berkas dari operator timing? Di panel Unggah hasil dari timing pilih sumber (saat ini SPORTident SiTiming, berkas Results HTML), lalu Pilih berkas hasil. Sistem mencocokkan nama, No. dada, dan kelas: Cocok langsung dicentang, Perlu dicek dan Belum terdaftar diputuskan panitia (Belum terdaftar bisa ditambahkan sebagai peserta). Status timing dipetakan otomatis: rtd = DNF, kode pos seperti m1/w4 = MP. Poin yang sudah diisi tidak berubah.",
      "Klik Terbitkan hasil: hasil per kelas tampil di halaman event situs, poin ditambahkan ke total atlet, sertifikat dibuat, klub menerima notifikasi.",
      "Unduh sertifikat (Semua sertifikat). Klub juga bisa mengunduh sertifikat atletnya di menu Daftar event. Setiap sertifikat punya QR verifikasi di situs.",
      "Salah input setelah terbit? Perbaiki lalu Simpan: poin atlet otomatis dikoreksi (hanya selisihnya). Tarik menyembunyikan hasil dan mengurangi kembali poinnya.",
    ],
    tips: ["Sertifikat hanya untuk peserta yang sudah registrasi ulang (hadir). Mode Hanya juara: peringkat 1 sampai N per kelas dengan hasil OK.", "Daftar sertifikat (menu Keanggotaan, Pengurus Provinsi): semua sertifikat yang pernah terbit dengan isi seperti saat diterbitkan, status Sah/Dicabut, jumlah unduhan, dan ekspor Excel; tab Log unduhan mencatat siapa mengunduh sertifikat apa dan kapan. Bila hasil dikoreksi setelah terbit, klik Terbitkan ulang: sertifikat yang isinya berubah mendapat kode baru dan kode lamanya dicabut (halaman verifikasi menampilkan penggantinya).", "Tanda tangan Ketua Umum & stempel: unggah sekali di Event → Pengaturan sertifikat (Pengurus Provinsi). Di form event centang Pakai tanda tangan Ketua Umum dan/atau Bubuhkan stempel; biarkan tidak dicentang bila sertifikat event itu tidak memakainya. Berkas disimpan privat, tidak tampil di situs.", "Pengurus Provinsi bisa mengaktifkan/menonaktifkan fitur event untuk Pengurus Cabang & Klub di menu Peran & hak: Event sendiri, Persetujuan event, Hasil & sertifikat event sendiri, dan Daftar event (klub)."],
  },
  {
    id: "events-persetujuan", title: "Persetujuan event klub & cabang", roles: ["superadmin", "admin", "cabang"], perms: ["events.review"], href: "/admin/events?approval=pending",
    summary: "Event buatan Pengurus Klub/Cabang perlu disetujui sebelum tayang. Cukup satu penyetuju: event klub oleh Pengurus Cabang wilayahnya atau Pengurus Provinsi, event cabang oleh Pengurus Provinsi.",
    steps: [
      "Notifikasi masuk saat ada event diajukan. Di menu Events muncul pemberitahuan jumlah event yang menunggu; klik Tampilkan.",
      "Buka event (tombol Tinjau), periksa isinya, lalu klik Setujui, atau isi alasan dan klik Tolak.",
      "Penyelenggara menerima notifikasi beserta catatan Anda. Event yang disetujui langsung tampil di situs.",
    ],
  },
  {
    id: "peserta", title: "Peserta event & registrasi ulang", roles: REGION, perms: ["peserta.manage", "registrasi.checkin"], href: "/admin/peserta",
    summary: "Daftar peserta per event dan layar registrasi ulang di hari H untuk mencatat siapa yang benar-benar hadir. Peserta tanpa klub atau belum punya FIDI tetap bisa didaftarkan dengan catatan.",
    steps: [
      "Di menu Events, atur Jenis pendaftaran peserta: Antar klub (hanya klub berstatus terdaftar) atau Umum (boleh sekolah, instansi, komunitas, perorangan).",
      "Buka Peserta event → pilih event → Pilih dari klub & atlet (centang klub untuk memilih semua atlet aktifnya, atau buka klub untuk memilih atlet satu per satu; kelas dihitung otomatis), Tambah peserta (satu per satu), atau Impor (salin tabel dari Excel/Google Sheets termasuk baris judul, tempel, Periksa data, lalu Impor).",
      "Ada klub atau atlet baru, atau data atlet berubah setelah didaftarkan? Klik Sinkronkan data: periksa atlet baru yang bisa ditambahkan serta perubahan nama/jenis kelamin/tahun lahir, hapus centang yang tidak diinginkan, lalu Terapkan. Nomor dada, kehadiran, pembayaran, dan hasil tidak diubah.",
      "Pilih atlet SISDAT bila sudah terdaftar agar datanya terisi otomatis. Bila belum, isi manual: peserta tetap ikut dengan catatan Belum terdaftar sebagai atlet.",
      "Kelas peserta bawaannya sesuai usia pada tanggal event (tanggal lahir atlet SISDAT bila ada, selain itu tahun lahir): usia 20 → W20/M20, 21–34 → 21, 35+ → kelas master. Peserta boleh dinaikkan ke kelas di atas usianya (mis. usia 20 ke M21), tetapi tidak bisa di bawah usianya (usia 20 ke M18 ditolak / otomatis diganti). Klik Nomor dada otomatis untuk membagi nomor per kelas.",
      "Event bisa membatasi kelas lewat Kelas yang dibuka di form event (mis. hanya M18, W18, M20, W20, M21, W21). Pilih Men & Women bila event tidak memakai kelompok usia: semua putra masuk kelas Men dan semua putri kelas Women (bisa juga hanya salah satu). Bila kelas usia peserta tidak dibuka, ia digeser ke kelas dibuka terdekat: junior naik (M14 → M18), master ke kelas master terdekat atau 21. Di daftar peserta, keterangan biru Kelas dinaikkan… = peserta berada di atas kelas usianya (sengaja, atau karena kelas usianya tidak dibuka); keterangan merah Kelas dinaikkan menjadi M20 = kelasnya di bawah usia dan perlu dirapikan, rapikan sekaligus lewat Sesuaikan kelas di Rekap per kelas. Kelas di data atlet klub tidak berubah.",
      "Hari H: buka Registrasi ulang di HP, cari nama/nomor dada/klub/kode tiket, lalu tekan Hadir. Peserta yang belum terdaftar bisa didaftarkan di tempat dan langsung tercatat hadir.",
      "Event berbayar: di form event pilih Berbayar, isi biaya per peserta, info pembayaran (rekening/batas waktu), dan apakah boleh bayar di tempat. Status bayar tiap peserta (Belum bayar / Lunas / Dibebaskan) diatur di daftar peserta atau form peserta; biaya khusus (mis. potongan) bisa diisi per peserta.",
      "Klik Tiket untuk mengirim email ke setiap klub: daftar pesertanya, plus PDF tiket ber-QR khusus peserta yang belum punya kartu FIDI. Atlet pemegang FIDI cukup membawa kartu FIDI. Peserta tanpa klub: unduh PDF tiket lalu kirim manual.",
      "Hari H: di layar Registrasi ulang tekan Scan QR, arahkan kamera HP ke QR kartu FIDI atau QR tiket; peserta langsung tercatat hadir. Bila kartu/tiket tertinggal, cari nama, nomor dada, atau nomor FIDI.",
      "Event relay: centang Event relay (tim) di form event, pilih Kelas sama (semua anggota satu kelas, kelas tim = kelas anggota) atau Mix kelas (kategori tim diisi panitia, mis. Mix, Men, Women), serta jumlah atlet per tim (minimal 3, maksimal opsional). Setelah peserta terdaftar, buka Tim relay di halaman peserta event: Tambah tim, centang atlet (boleh lintas klub), atur urutan pelari dengan panah, lalu Simpan tim. Satu atlet hanya bisa masuk satu tim.",
      "Setelah acara, Ekspor Excel untuk daftar hadir, start list per kelas, rekap kelas, dan rekap klub.",
    ],
    tips: [
      "Beberapa petugas bisa registrasi ulang bersamaan dari HP masing-masing; data saling diperbarui tiap 15 detik dan peserta yang sudah ditandai di meja lain tidak tercatat dua kali.",
      "Bila sinyal putus, tanda Hadir disimpan di HP dan dikirim otomatis saat sinyal kembali (tanda Belum tersinkron). Jangan tutup atau hapus data browser sebelum tersinkron.",
      "Pengurus Cabang hanya melihat dan mengelola peserta dari klub di wilayahnya, tetapi di layar registrasi ulang bisa mencatat kehadiran semua peserta (tanpa nomor WA dan data diri).",
      "Nomor WA dan kontak darurat peserta hanya terlihat di daftar peserta dan ekspor, tidak di layar registrasi ulang.",
      "Registrasi ulang event berbayar: peserta yang belum lunas ditandai merah dan tombolnya berubah menjadi Bayar. Petugas bisa menerima pembayaran (tunai/QRIS/transfer) sekaligus menandai hadir, atau memilih Tandai hadir, bayar menyusul. Tab Belum bayar dan kartu ringkasan Hadir belum bayar membantu penagihan. Event gratis tetap cukup tekan Hadir.",
      "Tiket dikirim ke email profil klub dan email akun Pengurus Klub. Pilih Hanya peserta yang belum dikirimi agar peserta tambahan bisa dikirim tanpa mengulang semuanya. Batas Gmail sekitar 500 penerima per hari.",
      "QR tiket hanya berisi kode tiket, tanpa data pribadi; QR kartu FIDI dicocokkan lewat nomor FIDI. Bila kamera tidak bisa dibuka, izinkan akses kamera untuk situs ini di pengaturan peramban.",
    ],
  },
  {
    id: "kalender", title: "Kalender kegiatan", roles: PROV, perms: ["events.manage"], href: "/admin/kalender",
    summary: "Kalender bulanan bergaya kalender ponsel di halaman Events (/events), di atas Kegiatan Mendatang.",
    steps: [
      "Tambah agenda: judul, jenis (kompetisi, latihan, workshop, rapat, pendaftaran, libur, lainnya), tanggal mulai dan selesai, jam (kosongkan untuk agenda seharian), lokasi, dan tautan opsional.",
      "Di Pengaturan tampilan: tampilkan atau sembunyikan kalender, ubah judul dan deskripsi, pilih apakah event dari menu Events ikut tampil, dan pilih jenis agenda yang ditampilkan.",
      "Pengunjung bisa berpindah bulan, kembali ke Hari ini, dan mengetuk tanggal untuk melihat daftar agendanya.",
    ],
    tips: ["Event dari menu Events otomatis tampil sebagai Kompetisi atau Workshop dan tertaut ke halaman detailnya; tidak perlu diinput ulang.", "Agenda berjam tampil dengan garis warna dan jam; agenda seharian atau beberapa hari tampil sebagai label berwarna dengan ikon."],
  },
  {
    id: "delegasi", title: "Delegasi", roles: ALL, perms: ["delegasi.view","delegasi.manage"], href: "/admin/delegasi",
    summary: "Kontingen FONI DKI Jakarta untuk agenda di luar, misalnya FORNAS: kategori lomba, atlet yang diberangkatkan, dan hasilnya.",
    steps: [
      "Pengurus Provinsi: klik Buat delegasi, isi nama agenda, penyelenggara, lokasi, tanggal; tautkan ke event bila ada.",
      "Tambahkan kategori lomba (misalnya Sprint M21, Relay MIXED).",
      "Cari atlet (hanya atlet Aktif dari klub berstatus terdaftar) lalu Masukkan ke kategori. Pengurus Cabang wilayah asal dan akun klubnya langsung mendapat notifikasi.",
      "Bila kontingen sudah pasti, klik Kunci daftar (status Final): kategori dan atlet tidak bisa ditambah atau dikeluarkan lagi, tetapi no. dada dan hasil tetap bisa diisi. Klik Buka kunci bila perlu perubahan.",
      "Setelah lomba, klik Isi hasil pada tiap atlet: status Finish dengan urutan dan waktu, atau DNF, DSQ, DNS. Notifikasi hasil terkirim ke cabang dan klub. Klik Tandai selesai untuk mengunci hasil (Buka kunci hasil bila perlu koreksi).",
      "Klik Ekspor untuk mengunduh daftar kontingen: Excel (daftar atlet dengan tempat/tanggal lahir, No. FIDI, IOF ID, SI card, telepon; per kategori & hasil; rekap per Pengcab) atau PDF A4 untuk administrasi keberangkatan.",
    ],
    tips: ["Pengurus Cabang dan akun klub hanya melihat atlet dari wilayah atau klubnya sendiri, tanpa bisa mengubah; ekspor mereka juga hanya berisi atlet tersebut.", "Atlet berlomba atas nama FONI DKI Jakarta, bukan atas nama klub.", "Delegasi hanya bisa dihapus saat berstatus Draf."],
  },
  {
    id: "galeri", title: "Galeri kegiatan", roles: PROV, perms: ["galeri.manage"], href: "/admin/galeri",
    summary: "Album foto per kegiatan di halaman Galeri situs (/galeri). Setiap kegiatan punya halamannya sendiri dan bisa ditandai sebagai prestasi.",
    steps: [
      "Klik Tambah kegiatan, isi judul (alamat halaman terbentuk otomatis), jenis kegiatan (kejuaraan, latihan, workshop, mini event, lainnya), tanggal, lokasi, dan cerita singkat.",
      "Unggah foto: pilih atau seret banyak foto sekaligus. Foto otomatis diperkecil sebelum diunggah. Atur urutan dengan panah, beri keterangan, dan klik bintang untuk memilih foto sampul.",
      "Centang Album prestasi lalu isi capaiannya (mis. Juara Umum) agar tampil di filter Prestasi dengan label capaian.",
      "Hilangkan centang Tampilkan di situs untuk menyimpan sebagai draf.",
    ],
    tips: ["Foto yang dihapus dari album, atau seluruh foto saat kegiatan dihapus, ikut dihapus dari penyimpanan.", "Maksimal 120 foto per kegiatan; bagi kegiatan besar menjadi beberapa album bila perlu (mis. per hari)."],
  },
  {
    id: "peta", title: "Galeri peta", roles: REGION, perms: ["peta.manage"], href: "/admin/peta",
    summary: "Koleksi peta orienteering yang tampil di halaman Maps, dikelompokkan per wilayah, lengkap dengan riwayat mapper dan status Peta terbaru / Peta lama.",
    steps: [
      "Klik Tambah peta, isi nama, wilayah, skala, interval kontur, tahun pembuatan, standar (ISSprOM, ISSOM, ISOM, ISInOM, atau ketik sendiri), perangkat lunak (OCAD, OOM, OCCA, atau ketik sendiri), dan luas area.",
      "Di bagian Mapper & riwayat pembaruan, catat Pembuat pertama (boleh lebih dari satu orang). Setiap kali peta diperbarui, klik + Pembaruan lalu isi nama mapper, bulan & tahun (tanggal opsional), dan apa yang diperbarui. Riwayat lama tetap tersimpan dan tampil di situs.",
      "Unggah gambar peta dan isi kontak pemetaan. Tombol Minta akses di situs membuka email ke Email kontak peta; bila kosong, permintaan dikirim ke fonijakarta@gmail.com.",
    ],
    tips: ["Status dihitung otomatis: Peta terbaru bila tahun terakhir peta paling lama 2 tahun dari tahun berjalan, selain itu Peta lama. Tahun terakhir = tahun pembaruan terakhir, atau tahun pembuatan bila belum pernah diperbarui.", "Nama mapper bisa dipilih dari tenaga ahli Mapper terdaftar atau diketik bebas.", "Akun cabang hanya melihat dan mengelola peta di wilayahnya; kolom wilayah terkunci otomatis."],
  },
  {
    id: "klub", title: "Klub & atlet", roles: REGION, perms: ["klub.manage"], href: "/admin/klub",
    summary: "Klub anggota beserta atletnya. Buka klub untuk mengelola daftar atlet dan poinnya.",
    steps: [
      "Klik Tambah klub, isi nama dan wilayah, centang Terdaftar resmi bila sudah terdaftar di FONI DKI.",
      "Setelah disimpan Anda diarahkan ke halaman klub; klik Tambah atlet.",
      "Isi nama, jenis kelamin, kelas (misalnya M21, W18), IOF ID bila atlet sudah terdaftar di IOF (opsional, angka saja, misalnya 33336), dan poin untuk tiap sistem poin yang aktif.",
      "Unggah Dokumen legalitas klub (akta, SK, atau surat keterangan) di panel Dokumen legalitas pada halaman klub: maksimal 2 berkas, PDF/JPG/PNG/WebP, maks 1,5 MB per berkas. Klub yang belum punya dokumen ditandai Legalitas belum di daftar klub.",
      "Menghapus klub ikut menghapus semua atletnya; pastikan sebelum mengonfirmasi.",
      "Tombol Excel dan PDF di kanan atas mengunduh data sesuai filter yang sedang aktif: Excel berisi sheet Klub dan sheet Atlet, PDF berukuran A4 berisi ringkasan dan daftar atlet per klub. Di halaman satu klub, tombol yang sama mengunduh klub itu saja. Data pribadi atlet dan nomor WhatsApp pengurus tidak ikut diekspor.",
    ],
    tips: ["Pengurus Cabang hanya bisa mengubah atau menghapus data yang dibuat akunnya sendiri. Data yang dibuat Pengurus Provinsi (atau akun lain) tampil dengan tombol Lihat dan form baca-saja; minta Pengurus Provinsi bila perlu perubahan. Menambah data baru di wilayah sendiri tetap boleh.", "Perubahan yang diajukan akun klub masuk ke menu Persetujuan atlet, bukan langsung tersimpan.", "Klub tanpa banner otomatis memakai banner bawaan FONI DKI Jakarta (peta kontur, lintasan orienteering, dan nama wilayah). Unggah logo agar logo klub tampil di pratinjau saat tautan halaman klub dibagikan.", "Satu IOF ID hanya untuk satu atlet; bila nomornya sudah dipakai, form menyebutkan atlet dan klub pemakainya.", "Bagian Profil & kontak (tanggal berdiri, sekretariat, kontak, email, media sosial) dan Susunan pengurus (periode, ketua, sekretaris, bendahara beserta nomor WhatsApp) semuanya opsional. Nama pengurus dan periode tampil di halaman klub publik; nomor WhatsApp pengurus hanya terlihat oleh pengurus berwenang dan akun klub itu.", "Kolom Akun klub menunjukkan klub mana yang sudah punya akun Pengurus Klub (beserta emailnya) dan mana yang belum; saring dengan filter Akun klub. Pengurus Cabang bisa klik Ajukan akun untuk klub di wilayahnya: permohonan masuk ke Pengajuan dan akunnya dibuat otomatis saat disetujui Pengurus Provinsi. Superadmin bisa langsung Buat akun."],
  },
  {
    id: "atlet", title: "Rekap atlet", roles: ALL, perms: ["atlet.view"], href: "/admin/atlet",
    summary: "Daftar seluruh atlet sesuai cakupan: Provinsi melihat semua, Cabang wilayahnya, Klub atletnya sendiri. Lengkap dengan angka ringkas, filter, urutan, dan halaman detail.",
    steps: [
      "Saring dengan kotak cari (nama, klub, SI card, IOF ID), wilayah, klub, jenis kelamin, kelas, dan status.",
      "Urutkan lewat pilihan Urutkan dan Arah, atau klik judul kolom tabel. Poin per sistem juga bisa diurutkan.",
      "Klik baris untuk membuka detail: IOF ID (tautan ke profil di IOF World Ranking), data diri, poin, riwayat delegasi beserta hasil, dan riwayat pengajuan.",
      "Tombol Ubah data (atau Ajukan perubahan untuk akun klub) membuka form atlet. Data diri hanya terlihat oleh pengurus yang berwenang.",
      "Centang beberapa atlet di daftar lalu pilih Unduh ZIP (PDF per orang, tersusun folder wilayah/klub dengan nama file otomatis \"<nomor> - <nama>.pdf\") atau Cetak 1 PDF (gabungan). Di halaman klub ada tombol FIDI semua untuk seluruh atlet klub.",
      "Tombol FIDI (PDF) mengunduh kartu anggota FIDI (FONI DKI Identity) ukuran CR80 (satu sisi) dengan kode QR besar di tengah untuk verifikasi dan registrasi ulang event, serta nomor anggota dan foto. Bisa diunduh oleh Pengurus Klub, Pengurus Cabang wilayahnya, atau Provinsi.",
    ],
    tips: ["Atlet berstatus Nonaktif tetap tercatat tetapi tidak tampil di situs publik.", "Atlet yang berhenti, pindah, atau cuti cukup diubah menjadi Nonaktif, jangan dihapus. Atlet yang sudah pernah ikut event atau delegasi tidak bisa dihapus; Hapus hanya untuk data salah input atau ganda.", "Nomor anggota FIDI-A-<wilayah>-xxxxx (P Pusat, U Utara, B Barat, S Selatan, T Timur, K Kepulauan Seribu) diberikan otomatis per wilayah dan tidak berubah. FIDI diverifikasi publik di /verifikasi/<nomor>.", "Kelas mengikuti usia (dihitung dari tanggal lahir, bertambah otomatis): usia tidak boleh melebihi kelas junior M/W10–20, misalnya usia 19 tidak boleh di M18/W18; kelas di atas usia boleh. Kelas master (35+) minimal sesuai usianya. Kolom Usia menandai atlet yang harus ganti kelas (merah) dan yang 60 hari lagi harus naik kelas (kuning). Klub mengajukan ubah kelas; pengcab (atlet di wilayahnya) dan pengprov bisa langsung klik Ganti kelas."],
  },
  {
    id: "sdm", title: "Tenaga ahli", roles: REGION, perms: ["sdm.manage"], href: "/admin/sdm",
    tips: ["Status sertifikasi: pilih Tersertifikasi (wajib melampirkan minimal satu dokumen sertifikat; PDF, gambar, Word, atau Excel, maks 1,5 MB per berkas, maks 8 berkas) atau Belum tersertifikasi. Keduanya tampil di situs dengan pita yang berbeda; dokumen hanya terlihat oleh pengurus berwenang.", "Kolom Klub: pilih klub yang ada di sistem agar SDM tampil di halaman klub tersebut (publik dan admin) dan namanya ikut berubah bila klub berganti nama; pilih Klub lain (di luar sistem) untuk menulis nama klub bebas tanpa membuat klub baru.", "Tombol FIDI di baris atau halaman ubah mengunduh kartu FIDI tenaga ahli (PDF) dengan nomor anggota FIDI-S-<wilayah>-xxxxx dan QR verifikasi. Lengkapi foto agar kartu tampil utuh."],
    summary: "Daftar mapper, course planner, dan event adviser per wilayah, tersertifikasi maupun belum, tampil di halaman Keanggotaan dengan pita status sertifikasi.",
    steps: ["Klik Tambah tenaga ahli, isi nama, bidang keahlian, wilayah, telepon, klub, dan status sertifikasi (lampirkan dokumen bila tersertifikasi).", "Nomor telepon tampil di situs publik; pastikan sudah disetujui pemiliknya."],
  },
  {
    id: "persetujuan", title: "Persetujuan atlet", roles: REGION, perms: ["persetujuan.review"], href: "/admin/persetujuan",
    summary: "Pengajuan perubahan dari akun klub: tambah, ubah, hapus atlet (termasuk IOF ID), dan perubahan profil klub (nama, logo, banner, kontak, susunan pengurus).",
    steps: [
      "Buka Persetujuan atlet; pengajuan yang menunggu tampil paling atas.",
      "Saring dengan filter Jenis, Wilayah, dan Klub bila pengajuan banyak.",
      "Periksa tiap kartu: badge warna menunjukkan jenisnya (hijau Tambah atlet, biru Ubah atlet, merah Hapus atlet, ungu Ubah profil klub). Ubah atlet dan Ubah profil klub menampilkan tabel Sebelum → Sesudah berisi data yang berubah saja; baris Jika disetujui menjelaskan akibatnya.",
      "Klik Setujui untuk menerapkannya langsung ke data, atau Tolak dengan alasan. Untuk beberapa sekaligus, centang kartunya lalu klik Setujui (n) / Tolak (n) di bilah atas.",
      "Pengaju mendapat notifikasi atas keputusan Anda.",
    ],
    tips: ["Cabang hanya melihat pengajuan dari klub di wilayahnya.", "Cukup satu peninjau: Pengcab wilayah klub atau Pengprov. Pengajuan yang sudah ditinjau salah satunya tidak perlu ditinjau lagi."],
  },
  {
    id: "pengajuan", title: "Pengajuan", roles: ["superadmin", "admin", "cabang", "klub"], href: "/admin/pengajuan",
    summary: "Pengajuan berjenjang dengan lampiran: klub ke cabang, cabang ke provinsi. Jenisnya event atau kegiatan, peta, sertifikasi SDM, dan umum.",
    steps: [
      "Pengaju: klik Buat pengajuan, pilih jenis, isi judul dan uraian, lengkapi detail sesuai jenis, lalu lampirkan dokumen (PDF, gambar, Word, Excel; maks 1,5 MB per file, 8 file).",
      "Pengaju: pilih prioritas dan tenggat bila ada, klik Kirim pengajuan. Peninjau mendapat notifikasi.",
      "Peninjau: buka pengajuan, unduh lampiran, lalu Setujui, Minta perbaikan, atau Tolak. Catatan wajib untuk dua pilihan terakhir.",
      "Pengaju: bila diminta perbaikan, buka pengajuan, klik Perbaiki & ajukan ulang, lalu kirim lagi.",
    ],
    tips: ["Jenis Permohonan akun Pengurus Klub hanya untuk Pengurus Cabang: pilih klub di wilayah yang belum punya akun, isi email dan kontak pengurus klub. Pengurus Provinsi menyetujui lewat tombol Setujui & buat akun; sandi awal tampil sekali kepada penyetuju untuk diteruskan ke klub.", "Pengajuan yang sudah disetujui atau ditolak tidak bisa diubah atau dihapus.", "Pengurus Provinsi dapat melihat dan meninjau semua pengajuan, termasuk yang ditujukan ke cabang."],
  },
  {
    id: "laporan", title: "Laporan", roles: REGION, href: "/admin/laporan",
    summary: "Laporan berjenjang: Pengurus Cabang ke Pengurus Provinsi, Pengurus Provinsi ke Pengurus Pusat. Laporan tingkat klub menjadi tanggung jawab Pengurus Cabang masing-masing wilayah (dirangkum dalam laporan cabang), sehingga akun klub tidak membuat laporan. Jenisnya bulanan, kegiatan, tahunan, dan khusus.",
    steps: [
      "Klik Buat laporan, pilih jenis dan periode, isi judul dan ringkasan.",
      "Isi bagian: kegiatan (wajib), prestasi, keanggotaan, keuangan ringkas, kendala, rencana. Isi angka ringkas bila ada, lampirkan foto atau bukti.",
      "Simpan draf bila belum lengkap (hanya Anda yang melihat), atau Kirim laporan agar penerima diberi tahu.",
      "Penerima menekan Terima atau Minta perbaikan dengan catatan. Laporan yang diminta perbaikan bisa Anda ubah dan kirim ulang.",
      "Laporan Pengurus Provinsi ke Pusat ditandai 'Sudah diserahkan' secara manual karena Pengurus Pusat belum memakai sistem ini.",
    ],
    tips: ["Laporan yang sudah diterima terkunci dan tidak bisa diubah.", "Bagian Angka ringkas memudahkan rekap tahunan; isi dengan angka saja."],
  },
  {
    id: "arsip", title: "Arsip", roles: PROV, perms: ["arsip.manage"], href: "/admin/arsip",
    summary: "Penyimpanan dokumen organisasi FONI DKI Jakarta: SK, surat masuk dan keluar, notulen, legalitas, kerja sama, keuangan, dokumentasi.",
    steps: [
      "Klik Tambah arsip, isi judul, kategori, nomor dan tanggal dokumen, penerbit, tujuan, keterangan, dan tag.",
      "Unggah berkasnya: satu arsip bisa berisi banyak berkas (mis. surat, lampiran, dan foto). Pilih beberapa sekaligus atau seret ke kotak unggah (maks 1,5 MB per file, 20 file).",
      "Klik arsip di daftar untuk melihatnya: detail dokumen di kiri dan pratinjau berkas di kanan. PDF dan gambar tampil langsung; Word dan Excel dibuka atau diunduh. Gunakan panah untuk berpindah antarberkas.",
      "Klik Ubah untuk mengedit data atau menambah/menghapus berkas; Hapus untuk menghapus arsip beserta seluruh berkasnya.",
      "Cari kembali lewat kata kunci judul, nomor, penerbit, atau filter kategori dan tahun.",
    ],
    tips: ["Tandai Rahasia untuk dokumen sensitif sebagai pengingat; aksesnya tetap hanya Pengurus Provinsi.", "Berkas dibuka lewat tautan sementara 1 jam, tidak bisa disebarkan sebagai tautan permanen."],
  },
  {
    id: "surat", title: "Surat", roles: PROV, perms: ["surat.manage"], href: "/admin/surat",
    summary: "Daftar surat FONI DKI Jakarta (internal, eksternal, lainnya), terpisah dari Arsip. Tersinkron DUA ARAH dengan spreadsheet Surat-surat (tab S. INTERNAL, S. EKSTERNAL, S. LAINNYA).",
    steps: [
      "Klik Tambah surat, pilih kategori. Nomor urut berikutnya terisi otomatis menurut kategori dan tahun; bulan (Romawi) dan tahun mengikuti tanggal keluar. Pratinjau nomor surat, mis. 026/B/SB/FONI-DKI/XI/2026, tampil di form.",
      "Isi perihal, tujuan, instansi, PIC FU, A.N FU, lampiran, dan keterangan. Isi Link (mis. Google Drive) dan/atau unggah berkas surat (PDF/gambar).",
      "Klik Simpan: SISDAT menarik perubahan dari spreadsheet lebih dulu, menyimpan surat, lalu menulis ulang ketiga tab.",
      "Surat juga boleh dicatat langsung di spreadsheet pada tab yang sesuai; baris itu masuk ke SISDAT saat sinkron berikutnya (saat menyimpan, saat halaman Surat dibuka bila sinkron terakhir lewat 3 menit, atau lewat Sinkronkan sekarang).",
      "Gunakan tab Semua/Internal/Eksternal/Lainnya, filter tahun dan jenis, atau cari nomor/perihal. Klik surat untuk melihat detail dan berkasnya.",
    ],
    tips: [
      "Jangan mengubah atau menghapus kolom tersembunyi Y (ID SISDAT) di spreadsheet.",
      "Baris templat kosong (hanya nomor urut) di spreadsheet tidak dianggap surat dan akan dirapikan saat sinkron.",
      "Kode jenis: SB Surat Biasa, SU Surat Umum, UN Undangan, SK Surat Keputusan, SM Surat Mandat, SP Surat Pengantar, RK Rekomendasi, SKT Keterangan, MO Kerjasama, PN Pengesahan, PR Proposal, IN Invoice/Tagihan, PH Penghargaan.",
      "Bawaan untuk Superadmin dan Admin Provinsi; hak ini bisa diatur di Peran & hak.",
    ],
  },
  {
    id: "bendahara", title: "Kas Pengprov (buku kas)", roles: ["superadmin", "bendahara"], perms: ["kas.manage"], href: "/admin/bendahara",
    summary: "Buku kas FONI DKI Jakarta: pemasukan, pengeluaran, saldo, dan bukti/nota. Tersinkron DUA ARAH dengan spreadsheet TABLE KAS - FONI DKI (tab Buku Kas Master); tab Dashboard dan Laporan di spreadsheet ikut terbarui lewat rumusnya.",
    steps: [
      "Klik Catat transaksi, pilih Pemasukan atau Pengeluaran, isi tanggal, jumlah, kategori (pilih atau ketik baru), keterangan, dan PIC.",
      "Unggah bukti (foto nota, kuitansi, PDF), boleh lebih dari satu, dan/atau isi Link nota (mis. tautan Google Drive). Di spreadsheet, kolom Link Nota / Bukti menampilkan catatan nota yang bertautan dan tautan \"Bukti di SISDAT\" bila ada bukti terunggah.",
      "Klik Simpan: SISDAT menarik perubahan dari spreadsheet lebih dulu, menyimpan transaksi, lalu menulis ulang tab Buku Kas Master.",
      "Transaksi juga boleh dicatat langsung di spreadsheet (baris baru di bawah data). Baris itu masuk ke SISDAT saat sinkron berikutnya: ketika ada yang menyimpan di SISDAT, saat halaman Kas Pengprov dibuka (bila sinkron terakhir lewat 3 menit), atau lewat tombol Sinkronkan sekarang.",
      "Klik transaksi untuk melihat detail dan pratinjau bukti; Ubah atau Hapus dari halaman itu.",
    ],
    tips: [
      "Jangan mengubah atau menghapus kolom tersembunyi K (ID SISDAT) di spreadsheet; kolom itu menghubungkan baris dengan transaksi SISDAT.",
      "Menghapus baris di spreadsheet akan menghapus transaksinya di SISDAT pada sinkron berikutnya. Pengaman: bila spreadsheet terbaca kosong, tidak ada yang dihapus.",
      "Hindari mengedit transaksi yang sama di SISDAT dan spreadsheet bersamaan; perubahan yang terakhir disimpan yang berlaku.",
      "Tautan di kolom Link Nota / Bukti (hyperlink atau chip berkas Drive) ikut tersinkron dua arah. Bila tautan lama hilang, gunakan Pulihkan tautan nota dari salinan spreadsheet di halaman Kas Pengprov.",
      "Bawaan: Superadmin, Admin, dan Bendahara Pengurus Provinsi yang bisa membuka menu ini (diatur di Peran & hak).",
    ],
  },
  {
    id: "klub-saya", title: "Klub saya", roles: ["klub"], href: "/admin/klub-saya",
    summary: "Data klub dan atlet Anda. Semua perubahan diajukan dulu ke Pengurus Cabang.",
    steps: [
      "Klik Ajukan atlet baru, isi data (termasuk IOF ID bila ada) dan poin, lalu Ajukan.",
      "Untuk mengubah atlet, klik Ajukan ubah pada barisnya. Untuk menghapus, klik Ajukan hapus.",
      "Untuk mengubah nama, logo, banner, profil & kontak, atau susunan pengurus klub, klik Ubah profil klub, isi perubahan, lalu kirim dengan catatan bila perlu.",
      "Pantau statusnya di Riwayat pengajuan (buka bagian Pelacakan untuk melihat siapa dan kapan). Pengajuan yang masih menunggu bisa dibatalkan.",
      "Unduh kartu anggota FIDI: tombol FIDI di baris atlet untuk satu kartu, atau FIDI semua / Cetak 1 PDF di kepala tabel untuk seluruh atlet klub.",
    ],
    tips: ["Wilayah dan status pendaftaran klub hanya bisa diubah pengurus cabang.", "Dokumen legalitas klub diunggah oleh Pengurus Cabang atau Pengurus Provinsi; akun klub hanya dapat melihat dan mengunduhnya. Serahkan berkas legalitas klub ke pengurus cabang.", "Data diri atlet (tanggal lahir, kontak, alamat, SI card) diajukan lewat form yang sama dan tidak tampil di situs publik.", "IOF ID (opsional) tampil di situs dan tertaut ke profil atlet di IOF World Ranking. Satu IOF ID hanya untuk satu atlet.", "Klub tanpa banner tampil dengan banner bawaan FONI DKI Jakarta; logo klub tampil di pratinjau tautan WhatsApp dan media sosial."],
  },
  {
    id: "sistem-poin", title: "Sistem poin", roles: PROV, perms: ["sistem_poin.manage"], href: "/admin/sistem-poin",
    summary: "Kolom poin atlet seperti NRE dan WRE. Bisa dinonaktifkan atau ditambah sistem baru, misalnya poin seri lokal.",
    steps: [
      "Klik Nonaktifkan untuk menyembunyikan kolom dari situs dan form tanpa menghapus datanya; klik Aktifkan untuk mengembalikan.",
      "Klik Tambah sistem, isi nama kolom, kode unik (huruf kecil), keterangan, dan urutan.",
      "Menghapus sistem ikut menghapus seluruh nilai poinnya.",
    ],
  },
  {
    id: "pengurus", title: "Pengurus", roles: ["superadmin"], perms: ["pengurus.manage"], href: "/admin/pengurus",
    summary: "Struktur kepengurusan di halaman Profil situs, dikelompokkan per bidang.",
    steps: ["Klik Tambah pengurus, pilih atau ketik kelompok, isi nama, jabatan, dan urutan.", "Pola urutan: nomor kelompok dikali 100 ditambah urutan anggota, misalnya 701, 702 untuk kelompok ke-7."],
    tips: ["FiDi pengurus: nomornya diambil dari kolom Urutan pengurus dengan format DKI-<Urutan>, mis. Urutan 101 → DKI-101 (terpisah dari nomor atlet dan tenaga ahli; Urutan harus unik), kecuali kelompok Pelindung, Pembina, dan Penasehat. Unduh lewat tombol FiDi di baris pengurus, atau FiDi semua / Cetak 1 PDF di kepala halaman. Kartu pengurus tanpa foto dan hanya memuat QR kecil untuk verifikasi, karena tidak dipakai untuk registrasi ulang.", "Mengubah Urutan pengurus juga mengubah nomor FiDi-nya; unduh ulang FiDi setelah mengubah Urutan."]
  },
  {
    id: "partner", title: "Mitra & sponsor", roles: ["superadmin"], perms: ["partner.manage"], href: "/admin/partner",
    summary: "Logo pendukung di beranda dan daftar sponsor di sidebar Berita.",
    steps: ["Pilih jenis Pendukung (logo wajib) atau Sponsor (tingkat platinum, gold, silver).", "Gunakan Tampilkan di situs untuk menyembunyikan sementara tanpa menghapus."],
  },
  {
    id: "akun", title: "Akun", roles: ["superadmin"], perms: ["akun.manage"], href: "/admin/akun",
    summary: "Membuat akun, menetapkan peran, mereset kata sandi, mencabut, atau menghapus akun.",
    steps: [
      "Isi email dan peran. Untuk Pengurus Cabang pilih wilayah; untuk Pengurus Klub pilih klubnya (satu akun per klub).",
      "Kosongkan kata sandi agar dibuat otomatis. Setelah disimpan, salin email dan sandi yang tampil, lalu kirim ke pemiliknya; sandi tidak ditampilkan lagi.",
      "Reset sandi dari tombol di baris akun. Ubah peran membuka halaman tersendiri. Cabut melepas akses tanpa menghapus user; Hapus menghapus user sepenuhnya.",
    ],
    tips: ["Satu wilayah hanya satu akun Pengurus Cabang dan satu klub hanya satu akun Pengurus Klub; pilihan yang sudah terpakai dinonaktifkan di form. Cabut akun lama dulu bila ingin mengganti pemegangnya.", "Superadmin tidak bisa dibuat dari halaman ini, dan akun superadmin hanya bisa diubah oleh superadmin.", "Pengurus Cabang hanya mengelola akun Pengurus Klub yang klubnya di wilayahnya: buat akun, reset sandi, cabut, dan hapus. Pengurus Cabang tidak bisa mengubah peran akun, dan email yang sudah dipakai akun lain tidak bisa digunakan. Klub yang belum punya akun tampil di bagian Klub tanpa akun dengan tombol Buat akun.", "Jika seseorang melihat pesan 'belum terdaftar sebagai admin' saat login, tetapkan perannya di sini lalu minta login kembali."],
  },
  {
    id: "pengumuman", title: "Pengumuman", roles: PROV, perms: ["pengumuman.manage"], href: "/admin/pengumuman",
    summary: "Banner yang tampil di dashboard pengguna. Pilih penerima (peran), jadwal tayang, dan nonaktifkan kapan saja.",
    steps: ["Klik Buat pengumuman, isi judul dan isi singkat, pilih jenis (informasi, kabar baik, perhatian, penting).", "Centang penerima dan atur jadwal bila perlu; gambar banner opsional.", "Gunakan Nonaktifkan untuk menyembunyikan tanpa menghapus."],
  },
  {
    id: "peran", title: "Peran & hak akses", roles: ["superadmin"], perms: ["peran.manage"], href: "/admin/peran",
    summary: "Matriks menu dan tindakan per peran (Admin, Humas, Bendahara, Pengurus Cabang, Pengurus Klub). Superadmin selalu memiliki semua hak dan tidak bisa diubah.",
    steps: [
      "Klik sakelar pada baris hak dan kolom peran. Perubahan tersimpan seketika dan langsung berlaku untuk semua akun peran itu, termasuk pembatasan di database.",
      "Tanda Diubah berarti berbeda dari bawaan sistem. Klik Kembalikan bawaan di kepala kolom untuk mengembalikan seluruh hak peran tersebut.",
      "Hak Pengurus Cabang tetap dibatasi ke wilayahnya sendiri meski diberi hak kelola.",
    ],
    tips: ["Hak Akun dan Peran & hak hanya bisa diubah superadmin (sakelarnya terkunci untuk akun lain).", "Untuk memberi hak berbeda pada satu orang, ubah perannya di menu Akun."],
  },
  {
    id: "aktivitas", title: "Riwayat aktivitas", roles: ["superadmin"], perms: ["aktivitas.view"], href: "/admin/aktivitas",
    summary: "Catatan otomatis setiap tambah, ubah, hapus data, serta masuk dan keluar akun, lengkap dengan siapa, kapan, dan kolom yang berubah.",
    steps: [
      "Saring per akun, aksi, modul, atau rentang waktu.",
      "Hapus satuan: tombol hapus di ujung baris. Hapus beberapa: centang baris (atau kotak di judul kolom untuk semua di halaman ini), lalu Hapus terpilih (maks 500 sekaligus).",
      "Hapus rentang tanggal: klik Hapus rentang tanggal, pilih Dari dan Sampai (WIB, termasuk kedua tanggal). Bila filter Aksi atau Modul sedang aktif, centang Hanya sesuai filter aktif untuk membatasi penghapusan.",
    ],
    tips: ["Hanya superadmin yang bisa menghapus; admin yang diberi hak lihat riwayat tidak bisa.", "Penghapusan permanen. Setiap penghapusan tercatat sebagai Hapus riwayat (jumlah dan rentangnya), dan catatan itu tidak bisa ikut dihapus.", "Catatan tidak bisa diubah dari aplikasi."],
  },
  {
    id: "penyimpanan", title: "Penyimpanan", roles: ["superadmin"], perms: ["penyimpanan.view"], href: "/admin/penyimpanan",
    summary: "Pemakaian Storage per akun dan per bucket, plus daftar file terbesar. Batas: gambar 5 MB, dokumen 1,5 MB per file, ditegakkan di bucket dan aplikasi.",
  },
  {
    id: "fidi", title: "FIDI, kartu anggota", roles: ["superadmin", "admin", "cabang", "klub"],
    summary: "FIDI (FONI DKI Identity) adalah kartu anggota resmi untuk atlet dan tenaga ahli: ukuran kartu nama CR80 (54 × 85,6 mm), satu sisi, berisi kode QR besar (verifikasi & registrasi ulang event), nama, klub, wilayah, nomor anggota, dan foto.",
    steps: [
      "Satu kartu: buka Detail atlet (menu Rekap atlet) atau halaman Ubah SDM, klik FIDI (PDF). Tombol FIDI juga ada di baris tabel atlet dan SDM.",
      "Banyak kartu: centang baris di Rekap atlet atau SDM, lalu pilih Unduh ZIP (PDF per orang, tersusun folder Wilayah/Klub dengan nama file \"<nomor> - <nama>.pdf\") atau Cetak 1 PDF (gabungan, satu halaman per orang). Maksimal 200 kartu per unduhan.",
      "Seluruh atlet satu klub: tombol FIDI semua di halaman klub (Pengurus Cabang/Provinsi) atau di Klub saya (Pengurus Klub). Seluruh SDM satu wilayah: tombol FIDI semua di daftar SDM.",
      "Cetak pada kertas atau PVC ukuran CR80 dengan skala 100% (tanpa fit to page) agar ukurannya tepat. Kartu cukup 1 sisi (depan saja).",
      "Verifikasi: pindai QR, atau buka fonijakarta.web.id/verifikasi/<nomor anggota>. Halaman itu publik dan hanya menampilkan nama, jenis, klub, wilayah, dan status.",
    ],
    tips: [
      "Siapa yang boleh mengunduh: Pengurus Klub untuk atletnya, Pengurus Cabang untuk atlet dan SDM wilayahnya, Pengurus Provinsi untuk semua.",
      "Nomor anggota: FIDI-A-<wilayah>-<urut> untuk atlet dan FIDI-S-<wilayah>-<urut> untuk tenaga ahli; kode wilayah P Pusat, U Utara, B Barat, S Selatan, T Timur, K Kepulauan Seribu. Diberikan otomatis saat data dibuat dan tidak berubah.",
      "Nomor FiDi permanen: tidak bergeser bila ada atlet lain yang dihapus, dan nomor atlet yang dihapus hangus (tidak dipakai lagi). Kode wilayah adalah wilayah klub saat atlet pertama kali didaftarkan; nomor tidak berubah bila klub atau atlet pindah wilayah.",
      "Lengkapi foto (persegi, wajah jelas) sebelum mencetak; tanpa foto kartu memakai siluet. Nama yang sangat panjang otomatis disingkat nama belakangnya; nama lengkap tetap tampil di halaman verifikasi saat QR dipindai.",
      "FiDi atlet baru bisa dibuka setelah data lengkap: nama, jenis kelamin, kelas, bergabung sejak, serta data diri (tanggal lahir, tempat lahir, telepon/WhatsApp, email, alamat). Tombol FiDi atlet yang belum lengkap tampil pudar; arahkan kursor untuk melihat kolom yang kurang. Unduhan massal menampilkan daftar atlet yang belum lengkap lalu menawarkan unduh yang sudah lengkap saja.", "Unduh ulang kartu bila data atlet berubah (nama, klub, kelas, foto). Atlet berstatus Nonaktif tetap bisa dicetak, tetapi halaman verifikasi menampilkan status nonaktif.",
    ],
  },
  {
    id: "situs-publik", title: "Situs publik & berbagi tautan", roles: ALL,
    summary: "Data yang disimpan di SISDAT langsung tampil di situs fonijakarta.web.id. Setiap halaman punya judul, deskripsi, dan gambar pratinjau sendiri saat tautannya dibagikan.",
    steps: [
      "Halaman klub (/keanggotaan/<klub>): banner, logo, profil, susunan pengurus, daftar atlet beserta IOF ID, dan tenaga ahli klub. Tombol Bagikan, WhatsApp, dan Salin tautan ada di halaman itu.",
      "Pratinjau tautan klub menampilkan logo, nama, wilayah, dan jumlah atlet. Klub tanpa logo memakai gambar bawaan FONI DKI Jakarta.",
      "Halaman Keanggotaan, Galeri peta, Event, Berita, dan Profil memiliki gambar pratinjau bermerek FONI DKI Jakarta dengan angka terbaru (jumlah klub, atlet, peta, artikel, pengurus).",
    ],
    tips: ["Gambar pratinjau diperbarui paling lama tiap jam. WhatsApp dan media sosial menyimpan pratinjau lama beberapa waktu; bila belum berubah, coba bagikan ulang nanti.", "Nomor WhatsApp pengurus klub, data diri atlet, dan dokumen sertifikat tidak pernah tampil di situs publik."],
  },
  {
    id: "pelacakan", title: "Pelacakan & jejak audit", roles: ALL,
    summary: "Setiap pengajuan (atlet, pengajuan umum, laporan) punya linimasa status: diajukan, ditinjau, disetujui/ditolak, diajukan ulang, lengkap dengan siapa dan kapan (WIB). Setiap data juga mencatat dibuat dan terakhir diubah oleh siapa.",
    tips: ["Seluruh waktu di SISDAT ditampilkan dalam Waktu Indonesia Barat (WIB).", "Linimasa ada di halaman detail pengajuan/laporan, kartu pengajuan atlet (bagian Pelacakan), dan detail atlet."],
  },
  {
    id: "sandi", title: "Ubah kata sandi", roles: ALL, href: "/admin/sandi",
    summary: "Setiap akun bisa mengganti kata sandinya sendiri dari menu akun di kanan atas (avatar) lalu Ubah kata sandi.",
    steps: ["Masukkan kata sandi saat ini, lalu kata sandi baru dua kali (minimal 8 karakter, memuat huruf dan angka).", "Setelah berhasil, sesi di perangkat ini tetap aktif, perangkat lain yang masih masuk otomatis dikeluarkan, dan perubahan tercatat di Riwayat aktivitas."],
    tips: ["Lupa sandi lama? Minta superadmin mereset dari menu Akun, lalu ganti sendiri setelah masuk.", "Setelah 5 kali salah memasukkan sandi saat ini, formulir dikunci 15 menit."],
  },
  {
    id: "notifikasi", title: "Notifikasi", roles: ALL, href: "/admin/notifikasi",
    summary: "Pemberitahuan pengajuan baru, permintaan perbaikan, dan keputusan. Klik notifikasi untuk membuka halamannya.",
    tips: ["Gunakan Tandai semua dibaca dan Bersihkan yang dibaca untuk merapikan daftar.", "Notifikasi belum dikirim lewat email."],
  },
];

export const FAQ: { q: string; a: string; roles: Role[] }[] = [
  { q: "Apa itu SISDAT?", a: "SISDAT (Sistem Data) adalah nama panel pengelolaan FONI DKI Jakarta ini: tempat Pengurus Provinsi, Cabang, dan Klub mengelola konten situs, keanggotaan, pengajuan, laporan, dan kartu anggota FIDI.", roles: ALL },
  { q: "Perubahan tidak muncul di situs publik?", a: "Situs diperbarui seketika setelah disimpan. Jika belum, muat ulang halaman tanpa cache (Ctrl+Shift+R atau Cmd+Shift+R).", roles: ALL },
  { q: "Lupa kata sandi?", a: "Bila masih bisa masuk, ganti sendiri lewat menu akun (avatar kanan atas) lalu Ubah kata sandi. Bila sudah tidak bisa masuk, hubungi superadmin untuk mereset dari menu Akun; belum ada reset mandiri lewat email.", roles: ALL },
  { q: "Unggahan gambar gagal?", a: "Pastikan format JPG, PNG, WebP, atau GIF dan ukuran di bawah 5 MB. Lampiran pengajuan dibatasi 1,5 MB per file.", roles: ALL },
  { q: "Kenapa saya tidak bisa membuka menu tertentu?", a: "Menu mengikuti hak peran akun yang diatur superadmin di Peran & hak. Halaman di luar hak Anda akan mengarahkan kembali ke dashboard; minta superadmin bila Anda memerlukan hak tambahan.", roles: ALL },
  { q: "QR pada kartu FIDI menampilkan 'nomor tidak ditemukan'?", a: "Kartu dicetak dengan nomor lama (format FDKI) sebelum penomoran FIDI per wilayah berlaku, atau datanya sudah dihapus. Unduh ulang kartunya; nomor anggota yang berlaku tampil di detail atlet atau halaman ubah SDM.", roles: ALL },
  { q: "Ukuran cetak kartu FIDI?", a: "CR80 (54 × 85,6 mm), sama dengan kartu ATM. Cetak skala 100%, cukup 1 sisi. Untuk cetak massal pakai Cetak 1 PDF (1 halaman per orang).", roles: ALL },
  { q: "Foto di kartu FIDI terpotong atau kosong?", a: "Unggah foto persegi dengan wajah di tengah di form atlet atau SDM; kartu otomatis memotong bulat. Tanpa foto, kartu memakai siluet.", roles: ALL },
  { q: "Jam di SISDAT berbeda dengan jam komputer saya?", a: "Semua waktu ditampilkan dalam WIB (Asia/Jakarta) agar seragam untuk seluruh pengurus, apa pun zona waktu perangkat.", roles: ALL },
  { q: "Apa itu IOF ID dan wajibkah diisi?", a: "IOF ID adalah nomor atlet di International Orienteering Federation (contoh 33336). Opsional; bila diisi, tampil di halaman klub dan detail atlet sebagai tautan ke profil atlet di IOF World Ranking, serta tercetak di kartu FIDI.", roles: ALL },
  { q: "Logo klub tidak muncul saat tautan dibagikan di WhatsApp?", a: "Pastikan klub sudah mengunggah logo. WhatsApp menyimpan pratinjau lama beberapa waktu; bagikan ulang tautan beberapa saat kemudian atau kirim ke percakapan lain.", roles: ALL },
  { q: "Bagaimana memberi akses ke klub baru?", a: "Pastikan klubnya sudah ada di menu Klub, lalu buat akun berperan Pengurus Klub dan pilih klub tersebut.", roles: ["superadmin"] },
];
