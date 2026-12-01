import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { SITE_URL } from "@/lib/site";

const UPDATED = "1 Desember 2026";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Kebijakan privasi situs FONI Pengprov DKI Jakarta dan SISDAT: data yang diproses, siapa yang dapat melihatnya, penyimpanan, dan hak Anda.",
  alternates: { canonical: `${SITE_URL}/privacy-policy` },
};

const sections: LegalSection[] = [
  {
    id: "lingkup", title: "Lingkup",
    body: <>
      <p>Kebijakan ini berlaku untuk situs <strong>fonijakarta.web.id</strong> dan <strong>SISDAT</strong> (Sistem Data FONI DKI Jakarta), panel pengelolaan yang digunakan Pengurus Provinsi, Pengurus Cabang, dan Pengurus Klub. Pengelola data adalah Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta.</p>
      <p>Kami memproses data pribadi sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi dan hanya untuk keperluan pembinaan, keanggotaan, dan penyelenggaraan kegiatan orienteering.</p>
    </>,
  },
  {
    id: "pengunjung", title: "Pengunjung situs",
    body: <>
      <p>Anda dapat membaca seluruh halaman publik tanpa akun. Kami <strong>tidak memasang analitik, iklan, atau pelacak pihak ketiga</strong> dan tidak memasang cookie di halaman publik. Video YouTube di beranda diputar dalam mode privasi YouTube (youtube-nocookie.com).</p>
      <p>Penyedia hosting mencatat data teknis yang wajar (misalnya alamat IP dan jenis peramban) untuk keamanan dan menjaga layanan tetap berjalan. Saat Anda menghubungi kami lewat email atau WhatsApp, kami menerima informasi yang Anda kirimkan dan hanya menggunakannya untuk menanggapi Anda.</p>
    </>,
  },
  {
    id: "publik", title: "Data yang tampil untuk publik",
    body: <>
      <p>Untuk keperluan informasi keanggotaan dan kegiatan, data berikut dapat dilihat siapa saja:</p>
      <ul>
        <li><strong>Klub:</strong> nama, logo, banner, wilayah, status terdaftar, tanggal berdiri, alamat sekretariat, kontak resmi dan media sosial klub, serta nama dan periode pengurus.</li>
        <li><strong>Atlet:</strong> nama, foto, jenis kelamin, kelas, poin peringkat, dan IOF ID (bila diisi). Atlet berstatus nonaktif tidak ditampilkan.</li>
        <li><strong>Tenaga ahli:</strong> nama, bidang keahlian, klub, wilayah, nomor telepon, dan status sertifikasi.</li>
        <li><strong>Peta:</strong> nama mapper pembuat dan pembaruan, serta kontak pemetaan bila diisi.</li>
        <li><strong>Galeri, berita, dan event:</strong> foto dan keterangan kegiatan.</li>
        <li><strong>Verifikasi kartu FIDI</strong> (fonijakarta.web.id/verifikasi/&lt;nomor&gt;): nama, jenis anggota, klub, wilayah, dan status aktif.</li>
      </ul>
    </>,
  },
  {
    id: "privat", title: "Data yang tidak ditampilkan",
    body: <>
      <p>Data berikut <strong>tidak pernah tampil di situs publik</strong> dan hanya dapat dilihat pengurus yang berwenang (Pengurus Provinsi, Pengurus Cabang wilayahnya, dan klub pemilik data):</p>
      <ul>
        <li>Data diri atlet: tanggal dan tempat lahir, telepon, email, alamat, nomor SI card, dan catatan.</li>
        <li>Nomor WhatsApp ketua, sekretaris, dan bendahara klub.</li>
        <li>Dokumen sertifikat tenaga ahli, lampiran pengajuan dan laporan, dokumen event, serta arsip organisasi.</li>
      </ul>
      <p>Pembatasan ini diterapkan langsung di basis data, bukan hanya pada tampilan.</p>
    </>,
  },
  {
    id: "akun", title: "Akun SISDAT",
    body: <>
      <p>Akun hanya dibuat oleh pengurus (tidak ada pendaftaran terbuka). Untuk setiap akun kami menyimpan email, peran, serta wilayah atau klub yang dikelola. Kata sandi disimpan dalam bentuk terenkripsi oleh penyedia autentikasi dan tidak dapat dilihat siapa pun, termasuk superadmin.</p>
      <p>Untuk keamanan dan akuntabilitas, SISDAT mencatat <strong>riwayat aktivitas</strong>: masuk dan keluar (termasuk alamat IP), penggantian kata sandi, serta setiap penambahan, perubahan, dan penghapusan data beserta waktu dan akun pelakunya. Riwayat ini hanya dapat dilihat superadmin atau akun yang diberi hak.</p>
      <p>SISDAT menggunakan cookie sesi yang diperlukan agar Anda tetap masuk. Cookie ini tidak digunakan untuk pelacakan.</p>
    </>,
  },
  {
    id: "anak", title: "Atlet di bawah umur",
    body: <p>Banyak atlet orienteering berusia di bawah 18 tahun. Klub dan pengurus yang memasukkan data atau foto atlet di bawah umur wajib memperoleh persetujuan orang tua atau wali. Orang tua atau wali dapat meminta perubahan atau penghapusan data anaknya kapan saja melalui klub, Pengurus Cabang, atau kontak kami.</p>,
  },
  {
    id: "penyimpanan", title: "Tempat penyimpanan dan pihak ketiga",
    body: <>
      <p>Data disimpan di layanan basis data, autentikasi, dan penyimpanan berkas Supabase serta di-hosting oleh Vercel, keduanya pada pusat data di wilayah Asia Pasifik (Tokyo). Penyedia tersebut memproses data atas nama kami dan tidak menggunakannya untuk keperluan lain.</p>
      <p>Beberapa halaman dapat menampilkan video YouTube atau tautan ke WhatsApp, IOF World Ranking, dan media sosial. Saat Anda membuka layanan tersebut, kebijakan privasi masing-masing penyedia yang berlaku.</p>
      <p>Kami <strong>tidak menjual</strong> data pribadi dan tidak membagikannya kecuali diperlukan untuk penyelenggaraan kegiatan (misalnya pendaftaran delegasi), diwajibkan hukum, atau dengan persetujuan Anda.</p>
    </>,
  },
  {
    id: "retensi", title: "Lama penyimpanan",
    body: <>
      <ul>
        <li>Data keanggotaan disimpan selama seseorang terdaftar sebagai anggota, lalu dapat dinonaktifkan atau dihapus atas permintaan.</li>
        <li>Foto yang dihapus dari galeri ikut dihapus dari penyimpanan.</li>
        <li>Riwayat aktivitas disimpan untuk keperluan audit dan dapat dibersihkan secara berkala oleh superadmin; setiap pembersihan tetap tercatat.</li>
      </ul>
    </>,
  },
  {
    id: "hak", title: "Hak Anda",
    body: <>
      <p>Sesuai UU Pelindungan Data Pribadi, Anda berhak meminta akses, perbaikan, pembatasan, atau penghapusan data pribadi Anda, serta menarik persetujuan publikasi (misalnya foto). Atlet dan tenaga ahli dapat mengajukannya melalui klub atau Pengurus Cabang wilayahnya, atau langsung kepada kami.</p>
      <p>Kami menanggapi permintaan dalam waktu yang wajar. Sebagian data mungkin tetap kami simpan bila diwajibkan hukum atau diperlukan untuk catatan resmi hasil kejuaraan.</p>
    </>,
  },
  {
    id: "keamanan", title: "Keamanan",
    body: <p>Kami menerapkan kontrol akses berjenjang per peran dan wilayah, koneksi terenkripsi (HTTPS), batas percobaan masuk, dan pencatatan aktivitas. Tidak ada sistem yang sepenuhnya bebas risiko; bila terjadi insiden yang berdampak pada data pribadi, kami akan memberi tahu pihak terdampak sesuai ketentuan yang berlaku.</p>,
  },
  {
    id: "perubahan", title: "Perubahan kebijakan",
    body: <p>Kebijakan ini dapat diperbarui mengikuti perubahan layanan atau peraturan. Tanggal berlaku di bagian atas halaman menunjukkan versi terbaru.</p>,
  },
  {
    id: "kontak", title: "Hubungi kami",
    body: <p>Pertanyaan atau permintaan terkait data pribadi dapat dikirim melalui halaman <Link href="/contact">Hubungi Kami</Link> atau email <a href="mailto:fonijakarta@gmail.com">fonijakarta@gmail.com</a>.</p>,
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      updated={UPDATED}
      intro={<p>Kebijakan ini menjelaskan data apa yang kami proses di situs FONI DKI Jakarta dan SISDAT, siapa yang dapat melihatnya, berapa lama disimpan, dan hak Anda atas data tersebut.</p>}
      sections={sections}
    />
  );
}
