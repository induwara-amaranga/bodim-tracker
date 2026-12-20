"use client";

/**
 * Shrink a photo in the browser (max 1280 px, JPEG ~80%, usually 150–250 KB).
 * Re-encoding through a canvas also strips EXIF data, including GPS tags.
 */
export async function compressImage(file: File, maxSide = 1280, quality = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Could not encode image");
  // The bucket allows 1 MB; retry smaller in the rare case a photo is still too big.
  return blob.size > 1_000_000 && maxSide > 800 ? compressImage(file, 960, 0.7) : blob;
}
