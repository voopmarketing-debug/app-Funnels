// The video of the offer landing (/oferta). Paste the links here: a
// YouTube or Vimeo link, an https link to an .mp4, or a file kept in this
// project's public folder (for example "/landing/vsl-hero.mp4"). An empty
// string leaves the slot as a placeholder (see SHOW_VIDEO_PLACEHOLDERS).
export const LANDING_VIDEOS = {
  /** Under the headline: the hook and the promise (about 45 seconds). */
  hero: { src: "/landing/vsl-hero.mp4", poster: "/landing/vsl-hero-poster.jpg" },
  /** The offer landing, between the title of «Cómo lo hacemos» and its three cards: the AI video agent's video. Empty: that block shows no video. */
  como: { src: "/landing/demo.mp4", poster: "/landing/demo-poster.jpg" },
  /** The registration landing for the free class (/clase): the short video that sells the class (about 40 s). Empty: none. */
  clase: { src: "/landing/clase-promo.mp4", poster: "/landing/clase-promo-poster.jpg" },
  /** The class itself (/clase/ver): the video people watch before the plans appear. */
  claseVer: { src: "", poster: "" },
  /** The test page /vsl: the same video for now; paste the link of its own video here to change it. */
  vsl: { src: "/landing/vsl-hero.mp4", poster: "/landing/vsl-hero-poster.jpg" },
} as const;

/**
 * While a video is missing, its slot shows a framed placeholder so the layout
 * (and where each video goes) can be reviewed. Set to false before launch to
 * hide the slots that still have no link.
 */
export const SHOW_VIDEO_PLACEHOLDERS = true;

export type VideoSource = { kind: "youtube" | "vimeo" | "file"; url: string };

/**
 * Turns a pasted link into something that can be played, or null when it is
 * not a link we accept (anything that is not https, or an unknown host).
 */
export function videoSource(raw: string | null | undefined): VideoSource | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  // A file served by this same site (public folder).
  if (/^\/(?!\/)[\w\-./]+\.(mp4|webm|mov)$/i.test(text) && !text.includes("..")) return { kind: "file", url: text };
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return /^[\w-]{6,20}$/.test(id) ? { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    const id = u.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : null);
    return id && /^[\w-]{6,20}$/.test(id) ? { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean).find((p) => /^\d{5,12}$/.test(p));
    return id ? { kind: "vimeo", url: `https://player.vimeo.com/video/${id}` } : null;
  }
  if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return { kind: "file", url: u.toString() };
  return null;
}
