"use client";

import { upload } from "@vercel/blob/client";
import { SITE_IMAGE_MAX, siteFileProblem } from "@/lib/siteMedia";

/** A photo from a phone or a camera can weigh 15 MB: it goes up at the size a page uses. */
async function lighter(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.86));
  if (!blob) throw new Error("canvas");
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/webp" ? ".webp" : ".png"), { type: blob.type });
}

/** iPhone clips are often in a format (HEVC) that many browsers cannot show: better to know before the visitors do. */
function plays(file: File): Promise<boolean> {
  return new Promise((done) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const end = (ok: boolean) => {
      URL.revokeObjectURL(url);
      done(ok);
    };
    v.muted = true;
    v.onloadeddata = () => end(v.videoWidth > 0);
    v.onerror = () => end(false);
    setTimeout(() => end(true), 8000);
    v.src = url;
  });
}

/** Sends a photo or a short video to the business's web media, straight from the browser. */
export async function uploadSiteFile(businessId: string, file: File, opts: { video?: boolean; onProgress?: (percent: number) => void } = {}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const problem = siteFileProblem(file, opts.video ?? true);
  if (problem) return { ok: false, error: problem };
  try {
    let send = file;
    if (file.type.startsWith("video/")) {
      if (!(await plays(file))) return { ok: false, error: "Ese video no se puede ver en el navegador. Guárdalo como MP4 (H.264) y súbelo otra vez." };
    } else if (file.size > 1.5 * 1024 * 1024 && file.type !== "image/gif") {
      send = await lighter(file).catch(() => file);
    }
    if (!send.type.startsWith("video/") && send.size > SITE_IMAGE_MAX) return { ok: false, error: "La foto pesa más de 5 MB. Usa una más liviana." };
    const name = send.name.normalize("NFD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-{2,}/g, "-").slice(-60) || "archivo";
    const blob = await upload(`sites/${businessId}/${name}`, send, {
      access: "public",
      handleUploadUrl: "/api/attachments/upload",
      clientPayload: JSON.stringify({ businessId }),
      contentType: send.type,
      onUploadProgress: ({ percentage }) => opts.onProgress?.(Math.round(percentage)),
    });
    return { ok: true, url: blob.url };
  } catch (err) {
    console.error("uploadSiteFile failed:", err);
    return { ok: false, error: "No se pudo subir el archivo. Revisa tu conexión e intenta de nuevo." };
  }
}
