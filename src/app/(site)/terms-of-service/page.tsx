import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { SITE_URL } from "@/lib/site";

const UPDATED = "1 Desember 2026";

export const metadata: Metadata = {
  title: "Ketentuan Layanan",
  description: "Ketentuan penggunaan situs FONI Pengprov DKI Jakarta dan SISDAT: akun pengurus, data anggota, kartu FIDI, peta, galeri, dan batasan tanggung jawab.",
  alternates: { canonical: `${SITE_URL}/terms-of-service` },
};

const sections: LegalSection[] = [
  {
    id: "layanan", title: "Layanan",
    body: <>
      <p>Situs <strong>fonijakarta.web.id</strong> menyediakan informasi resmi FONI Pengprov DKI Jakarta: profil organisasi, berita, event dan kalender kegiatan, galeri kegiatan, galeri peta, serta direktori klub, atlet, dan tenaga ahli. Halaman publik dapat diakses tanpa akun.</p>
      <p><strong>SISDAT</strong> (fonijakarta.web.id/admin) adalah panel pengelolaan untuk Pengurus Provinsi, Pengurus Cabang, dan Pengurus Klub. Dengan menggunakan situs atau SISDAT, Anda menyetujui ketentuan ini dan <Link href="/privacy-policy">Kebijakan Privasi</Link>.</p>
    </>,
  },
  {
    id: "akun", title: "Akun SISDAT",
    body: <>
      <ul>
        <li>Akun diberikan oleh pengurus secara berjenjang: Pengurus Klub melalui Pengurus Cabang wilayahnya, Pengurus Cabang melalui Pengurus Provinsi. Satu klub dan satu wilayah cabang masing-masing memiliki satu akun.</li>
        <li>Pemegang akun bertanggung jawab menjaga kerahasiaan kata sandi, segera menggantinya bila dicurigai bocor, dan tidak meminjamkan akun kepada orang lain.</li>
        <li>Hak akses mengikuti peran dan wilayah yang ditetapkan pengurus. Mencoba mengakses data di luar hak tersebut dilarang.</li>
        <li>Pengurus Provinsi dapat menonaktifkan, mencabut, atau mengubah hak akun yang melanggar ketentuan atau tidak lagi menjabat.</li>
      </ul>
    </>,
  },
  {
    id: "data", title: "Data yang Anda masukkan",
    body: <>
      <ul>
        <li>Anda bertanggung jawab atas kebenaran data klub, atlet, tenaga ahli, peta, pengajuan, dan laporan yang Anda masukkan.</li>
        <li>Sebelum memasukkan data pribadi atau foto seseorang, pastikan Anda telah memperoleh persetujuan yang bersangkutan, atau persetujuan orang tua/wali untuk atlet di bawah umur.</li>
        <li>Perubahan data oleh akun klub berlaku setelah disetujui Pengurus Cabang. Pengurus berhak menolak atau meminta perbaikan data yang tidak sesuai.</li>
        <li>Berkas yang diunggah (foto, dokumen sertifikat, lampiran) harus milik Anda atau telah mendapat izin, dan tidak boleh memuat konten yang melanggar hukum, SARA, atau pornografi.</li>
      </ul>
    </>,
  },
  {
    id: "fidi", title: "Kartu anggota FIDI",
    body: <>
      <p>Kartu FIDI (FONI DKI Identity) adalah tanda keanggotaan atlet dan tenaga ahli yang diterbitkan melalui SISDAT. Keabsahannya dapat diperiksa di halaman verifikasi dengan memindai kode QR pada kartu.</p>
      <p>Kartu berlaku sampai tanggal yang tercetak dan selama status anggota aktif. Memalsukan, mengubah, atau menggunakan kartu milik orang lain dilarang dan dapat berakibat pencabutan keanggotaan.</p>
    </>,
  },
  {
    id: "peta", title: "Peta orienteering",
    body: <>
      <p>Pratinjau peta di Galeri Peta disediakan untuk informasi. Peta merupakan karya FONI DKI Jakarta dan/atau para mapper yang tercatat. Penggunaan peta untuk latihan, lomba, atau publikasi harus melalui permintaan akses kepada kontak pemetaan, dan tidak boleh diperbanyak, dijual, atau diubah tanpa izin tertulis.</p>
      <p>Status “Peta terbaru” atau “Peta lama” adalah penanda usia peta, bukan jaminan kesesuaian kondisi lapangan saat ini.</p>
    </>,
  },
  {
    id: "konten", title: "Konten dan hak kekayaan intelektual",
    body: <>
      <p>Logo, nama, desain situs, berita, foto galeri, dan materi lain di situs ini dilindungi hak kekayaan intelektual milik FONI Pengprov DKI Jakarta atau pihak terkait. Anda boleh membagikan tautan halaman; penggunaan ulang konten untuk keperluan lain memerlukan izin tertulis.</p>
      <p>Bila Anda keberatan atas foto diri atau anak Anda di galeri atau berita, hubungi kami dan kami akan meninjau penghapusannya.</p>
    </>,
  },
  {
    id: "informasi", title: "Informasi, poin, dan hasil",
    body: <p>Kami berupaya menjaga informasi event, kalender, poin peringkat, dan hasil lomba tetap akurat, namun dapat terjadi keterlambatan atau kekeliruan. Keputusan resmi panitia, Pengurus Provinsi, atau federasi tetap menjadi acuan bila berbeda dengan yang tampil di situs.</p>,
  },
  {
    id: "larangan", title: "Penggunaan yang dilarang",
    body: <ul>
      <li>Mengakses atau mencoba mengakses sistem, akun, atau data tanpa izin.</li>
      <li>Mengganggu layanan, termasuk pengiriman permintaan otomatis berlebihan atau unggahan berbahaya.</li>
      <li>Mengumpulkan data pribadi dari situs (misalnya nomor telepon tenaga ahli) untuk promosi, spam, atau tujuan di luar orienteering.</li>
      <li>Menyamar sebagai pengurus, klub, atau atlet lain.</li>
    </ul>,
  },
  {
    id: "pihak-ketiga", title: "Layanan dan tautan pihak ketiga",
    body: <p>Situs dapat memuat video YouTube serta tautan ke WhatsApp, IOF World Ranking, media sosial, dan situs lain. Kami tidak bertanggung jawab atas konten atau kebijakan layanan pihak ketiga tersebut.</p>,
  },
  {
    id: "tanggung-jawab", title: "Batasan tanggung jawab",
    body: <p>Situs dan SISDAT disediakan sebagaimana adanya. Sejauh diizinkan hukum, FONI Pengprov DKI Jakarta tidak bertanggung jawab atas kerugian yang timbul dari gangguan layanan, kekeliruan informasi, atau penggunaan situs yang tidak sesuai ketentuan ini.</p>,
  },
  {
    id: "perubahan", title: "Perubahan dan hukum yang berlaku",
    body: <p>Ketentuan ini dapat diperbarui sewaktu-waktu; tanggal berlaku di bagian atas halaman menunjukkan versi terbaru. Ketentuan ini tunduk pada hukum Republik Indonesia.</p>,
  },
  {
    id: "kontak", title: "Hubungi kami",
    body: <p>Pertanyaan terkait ketentuan ini dapat dikirim melalui halaman <Link href="/contact">Hubungi Kami</Link> atau email <a href="mailto:fonijakarta@gmail.com">fonijakarta@gmail.com</a>.</p>,
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Ketentuan Layanan"
      updated={UPDATED}
      intro={<p>Ketentuan ini mengatur penggunaan situs FONI Pengprov DKI Jakarta dan SISDAT, termasuk akun pengurus, data anggota, kartu FIDI, peta, dan konten galeri.</p>}
      sections={sections}
    />
  );
}
