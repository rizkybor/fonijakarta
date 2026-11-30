/** IOF ID atlet: angka 1–10 digit. */
export const IOF_ID_RE = /^\d{1,10}$/;

/** Halaman profil atlet di IOF World Ranking. */
export const iofProfileUrl = (iofId: string) => `https://ranking.orienteering.org/PersonView?person=${encodeURIComponent(iofId)}&ohow=FS`;
