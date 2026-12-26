import { BUTTON_LINK } from "@/lib/websiteContentV2";

// Where a button of a page goes, in the words of its owner: WhatsApp, a part of the page, one of their pages or a link.

export type TargetKind = "whatsapp" | "pagina" | "parte" | "link";

const WA = /^https?:\/\/(?:wa\.me\/|(?:api|web)\.whatsapp\.com\/send\/?\?(?:.*&)?phone=)\+?(\d*)/i;

/** The number and message of a WhatsApp link; null when it is another kind of link. */
export function readWhatsapp(url: string): { number: string; text: string } | null {
  const m = WA.exec(url);
  if (!m) return null;
  let text = "";
  try {
    text = new URL(url).searchParams.get("text") ?? "";
  } catch {
    // A link typed by hand: only its number is used.
  }
  return { number: m[1], text };
}

/** The digits of a number with its country; a Colombian cell phone typed without one gets it. Null when it is not a number. */
export function phoneDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digits)) return `57${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function whatsappUrl(number: string, text: string): string | null {
  const digits = phoneDigits(number);
  if (!digits) return null;
  const say = text.trim().slice(0, 300);
  return `https://wa.me/${digits}${say ? `?text=${encodeURIComponent(say)}` : ""}`;
}

/** What was typed as a link, ready to be saved ("instagram.com/x" gets its https://); null when it is not one. */
export function typedLink(raw: string): string | null {
  const v = raw.trim();
  if (!v || v === "#") return null;
  const full = BUTTON_LINK.test(v) ? v : /^[^\s@/:]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? `mailto:${v}` : /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i.test(v) ? `https://${v}` : v;
  return BUTTON_LINK.test(full) && full.length <= 1200 ? full : null;
}

/** The numbers that come as an example in the templates: nobody answers there. */
export function isSampleNumber(number: string): boolean {
  return /^(?:57)?3000000\d{3}$/.test(number) || /^0*$/.test(number);
}

export function prettyNumber(number: string): string {
  const m = /^57(\d{3})(\d{3})(\d{4})$/.exec(number);
  return m ? `+57 ${m[1]} ${m[2]} ${m[3]}` : number ? `+${number}` : "sin número";
}
