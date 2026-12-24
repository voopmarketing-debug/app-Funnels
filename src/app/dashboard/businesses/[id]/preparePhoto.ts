import { MAX_ATTACHMENT_BYTES } from "@/lib/attachmentLimits";

const MAX_SIDE = 2000;

/**
 * WhatsApp only delivers photos in JPG or PNG up to 5 MB: any other format (WebP, GIF, the iPhone's HEIC where the
 * browser can read it) or a heavier photo is redrawn as a JPG before uploading. Null when the browser can't open it.
 */
export async function preparePhoto(file: File): Promise<File | null> {
  if ((file.type === "image/jpeg" || file.type === "image/png") && file.size <= MAX_ATTACHMENT_BYTES.image) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // JPG has no transparency: without a ground it would come out black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob || blob.size > MAX_ATTACHMENT_BYTES.image) return null;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "foto"}.jpg`, { type: "image/jpeg" });
  } catch {
    return null;
  }
}
