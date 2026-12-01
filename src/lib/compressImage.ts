/** Perkecil foto di peramban (sisi terpanjang maks, JPEG) sebelum unggah. GIF dibiarkan. Dipakai galeri & berita. */
export async function compressImage(file: File, maxSide = 2000, quality = 0.82): Promise<Blob> {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  return blob && blob.size < file.size ? blob : file;
}

export const extOf = (type: string) => (type === "image/gif" ? "gif" : type === "image/png" ? "png" : type === "image/webp" ? "webp" : type === "image/svg+xml" ? "svg" : "jpg");
