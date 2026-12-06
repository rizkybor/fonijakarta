/** Logo Pengurus Cabang (Pengcab) FONI per wilayah; berkas di public/logo/pengcab/. */
export const PENGCAB_LOGOS: Record<string, string> = {
  "Jakarta Pusat": "/logo/pengcab/jakarta-pusat.png",
  "Jakarta Barat": "/logo/pengcab/jakarta-barat.png",
  "Jakarta Selatan": "/logo/pengcab/jakarta-selatan.png",
  "Jakarta Timur": "/logo/pengcab/jakarta-timur.png",
};

/** SK Ketua Umum Pengprov FONI DKI Jakarta tentang pengukuhan kepengurusan tiap Pengcab (Muscab 13 Juni 2026). */
export const PENGCAB_SK: Record<string, { nomor: string; periode: string }> = {
  "Jakarta Selatan": { nomor: "005/A/SK/FONI-DKI/VI/2026", periode: "2026–2031" },
  "Jakarta Barat": { nomor: "006/A/SK/FONI-DKI/VI/2026", periode: "2026–2031" },
  "Jakarta Timur": { nomor: "007/A/SK/FONI-DKI/VI/2026", periode: "2026–2031" },
  "Jakarta Pusat": { nomor: "008/A/SK/FONI-DKI/VI/2026", periode: "2026–2031" },
};

/** Daftar Pengcab yang sudah punya logo (urutan tampil di Beranda & Profil). */
export const PENGCAB_LIST = ["Jakarta Pusat", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur"].map((region) => ({ region, logo: PENGCAB_LOGOS[region], sk: PENGCAB_SK[region] ?? null }));

export const pengcabLogo = (region: string | null | undefined) => (region ? PENGCAB_LOGOS[region] ?? null : null);

/** Kelompok di tabel `pengurus` untuk ketua Pengcab; jabatan memuat nama wilayah, mis. "Ketua Pengcab Jakarta Pusat". */
export const PENGCAB_LEVEL = "Pengurus Cabang";
export const PENGCAB_POSITIONS = PENGCAB_LIST.map((p) => `Ketua Pengcab ${p.region}`);
/** Wilayah yang disebut dalam teks jabatan (cocok tanpa peduli huruf besar/kecil). */
export const regionInPosition = (position: string) => PENGCAB_LIST.find((p) => position.toLowerCase().includes(p.region.toLowerCase()))?.region ?? null;
