/**
 * Jenis & teks sertifikat event (migrasi 8000).
 * certificate_mode: none | winners (Juara saja) | participants (Peserta saja) | attendees (Juara + Peserta).
 * Teks bisa diubah per event (events.cert_texts); kunci kosong memakai bawaan.
 */
export type CertKindTexts = { heading: string; label: string; sentence: string };
export type CertTexts = { winner: CertKindTexts; participant: CertKindTexts };

export const CERT_TEXT_DEFAULTS: CertTexts = {
  winner: { heading: "SERTIFIKAT PENGHARGAAN", label: "Juara", sentence: "atas prestasinya meraih" },
  participant: { heading: "SERTIFIKAT KEIKUTSERTAAN", label: "Peserta", sentence: "atas partisipasinya sebagai" },
};
export const CERT_TEXT_MAX = { heading: 40, label: 20, sentence: 60 } as const;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Teks lengkap (kosong → bawaan). */
export function certTexts(raw: unknown): CertTexts {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown> | undefined>;
  const pick = (kind: keyof CertTexts): CertKindTexts => {
    const d = CERT_TEXT_DEFAULTS[kind], v = r[kind] ?? {};
    return {
      heading: clean(v.heading, CERT_TEXT_MAX.heading) || d.heading,
      label: clean(v.label, CERT_TEXT_MAX.label) || d.label,
      sentence: clean(v.sentence, CERT_TEXT_MAX.sentence) || d.sentence,
    };
  };
  return { winner: pick("winner"), participant: pick("participant") };
}

/** Simpan hanya teks yang berbeda dari bawaan (objek kosong = semua bawaan). */
export function certTextsToStore(t: CertTexts): Record<string, Partial<CertKindTexts>> {
  const out: Record<string, Partial<CertKindTexts>> = {};
  for (const kind of ["winner", "participant"] as const) {
    const diff: Partial<CertKindTexts> = {};
    for (const k of ["heading", "label", "sentence"] as const) if (t[kind][k] && t[kind][k] !== CERT_TEXT_DEFAULTS[kind][k]) diff[k] = t[kind][k];
    if (Object.keys(diff).length) out[kind] = diff;
  }
  return out;
}

export const certModeFrom = (winner: boolean, participant: boolean) =>
  winner && participant ? "attendees" : winner ? "winners" : participant ? "participants" : "none";
export const certModeFlags = (mode: string | null | undefined) => ({
  winner: mode === "winners" || mode === "attendees",
  participant: mode === "participants" || mode === "attendees",
});

/** Penerima sertifikat ini mendapat Sertifikat Juara? */
export const isWinnerCert = (mode: string | null | undefined, top: number | null | undefined, rank: number | null | undefined) =>
  certModeFlags(mode).winner && Boolean(rank && rank <= (top ?? 3));

/** "Juara 1 Kelas M18" / "Peserta Kelas M18" sesuai teks event. */
export function certTitleLine(t: CertTexts, winner: boolean, rank: number | null | undefined, cls: string | null | undefined) {
  return `${winner ? `${t.winner.label} ${rank}` : t.participant.label}${cls ? ` Kelas ${cls}` : ""}`;
}

/** Waktu tempuh untuk sertifikat: hanya bila status OK & waktu terisi; "00:45:12" -> "45:12". Selain itu null (kolom disembunyikan). */
export function certResultTime(status: string | null | undefined, time: string | null | undefined): string | null {
  if ((status ?? "ok") !== "ok") return null;
  const t = (time ?? "").trim();
  if (!t || !/\d/.test(t)) return null;
  return t.replace(/^00:(?=\d{2}:\d{2})/, "");
}
