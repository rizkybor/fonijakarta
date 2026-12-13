/** Tampilan waktu tempuh: "00:45:12" → "45:12"; kosong → "–". Fungsi murni (aman di server & klien). */
export const fmtResultTime = (t: string | null | undefined) => (t ? t.replace(/^00:/, "") : "–");
