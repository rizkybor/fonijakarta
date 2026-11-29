const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

/**
 * Teks tanggal Indonesia untuk kolom events.date:
 *  "24 Mei 2026", "5-6 Agustus 2026", "30 Juli - 2 Agustus 2026", "20 Desember 2026 - 3 Januari 2027"
 */
export function formatIndoRange(startsAt: string, endsAt?: string | null): string {
  const s = parts(startsAt);
  const sText = `${s.d} ${MONTHS[s.m - 1]} ${s.y}`;
  if (!endsAt || endsAt === startsAt) return sText;

  const e = parts(endsAt);
  if (s.y === e.y && s.m === e.m) return `${s.d}-${e.d} ${MONTHS[s.m - 1]} ${s.y}`;
  if (s.y === e.y) return `${s.d} ${MONTHS[s.m - 1]} - ${e.d} ${MONTHS[e.m - 1]} ${s.y}`;
  return `${sText} - ${e.d} ${MONTHS[e.m - 1]} ${e.y}`;
}
