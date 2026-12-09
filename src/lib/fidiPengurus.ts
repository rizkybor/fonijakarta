/** FiDi pengurus tidak berlaku untuk kelompok Pelindung, Pembina, dan Penasehat ("Pembinaan" tetap berhak).
 *  Sama dengan pengurus_fidi_eligible() di migrasi 6600. */
export const pengurusFidiEligible = (level: string | null | undefined) =>
  !/(^|[^a-z])(pelindung|pembina|penasehat|penasihat)([^a-z]|$)/i.test(level ?? "");

/** Format nomor FiDi pengurus: DKI-001 (terpisah dari nomor atlet / tenaga ahli). */
export const PENGURUS_NO_RE = /^DKI-\d{3,}$/;
