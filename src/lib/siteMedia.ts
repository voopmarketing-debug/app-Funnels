// Photos and short videos the owner puts in their web pages: what is accepted, the same in the browser and the server.

export const SITE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
export const SITE_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const SITE_MEDIA_TYPES = [...SITE_IMAGE_TYPES, ...SITE_VIDEO_TYPES];
/** A short clip: heavier ones make the page slow to open on a phone. */
export const SITE_VIDEO_MAX = 25 * 1024 * 1024;
export const SITE_IMAGE_MAX = 5 * 1024 * 1024;

export const isClip = (url: string) => /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(url);

/** Why a file cannot go into a page, for the person; null when it can. */
export function siteFileProblem(file: { type: string; size: number }, video = true): string | null {
  const type = file.type.toLowerCase();
  if (SITE_IMAGE_TYPES.includes(type)) return null;
  if (SITE_VIDEO_TYPES.includes(type)) {
    if (!video) return "Aquí va una foto (JPG, PNG o WebP).";
    return file.size > SITE_VIDEO_MAX ? `El video pesa ${Math.round(file.size / 1048576)} MB y el máximo es ${SITE_VIDEO_MAX / 1048576} MB. Recórtalo o expórtalo más liviano.` : null;
  }
  return video ? "Usa una foto (JPG, PNG o WebP) o un video (MP4, WebM o MOV)." : "Usa una foto (JPG, PNG o WebP).";
}
