/** Berkas hasil lomba (bucket publik "hasil"). */
export const RESULT_ACCEPT: Record<string, string> = {
  "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "text/csv": "csv", "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};
export const RESULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB per berkas (gambar dikompres otomatis di browser)
export const RESULT_MAX_COUNT = 20;
export const RESULT_LABELS = ["Hasil keseluruhan", "Sprint", "Middle", "Long", "Relay", "Score-O", "Kelas Putra", "Kelas Putri", "Split time"];
export type EventResult = { id: string; event_id: string; path: string; name: string; size: number; mime: string; label: string | null; sort_order: number; created_at: string };
export const resultKind = (mime: string) => (mime === "application/pdf" ? "pdf" : mime.startsWith("image/") ? "image" : "sheet");
export const fmtSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
