/** Dokumen legalitas klub: batas berkas (dipakai klien & server; ditegakkan juga oleh migrasi 6400). */
export const LEGAL_MAX_FILES = 5;
export const LEGAL_MAX_BYTES = 1024 * 1024; // 1 MB per berkas
export const LEGAL_ACCEPT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export type LegalDoc = { id: string; name: string; size: number; mime: string; created_at: string; url: string | null };
