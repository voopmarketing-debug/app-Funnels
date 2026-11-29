// Link buttons under the private message of a comment auto-reply. Messenger
// and Instagram show at most three, with a title of up to 20 characters.
// Pure on purpose: the editor (a client component) and the server both use it.

export type PrivateButton = { text: string; url: string };

export const MAX_PRIVATE_BUTTONS = 3;
export const MAX_BUTTON_TITLE = 20;

/** The buttons that are complete and valid (https link, short title); anything else is dropped. */
export function cleanPrivateButtons(value: unknown): PrivateButton[] {
  if (!Array.isArray(value)) return [];
  const out: PrivateButton[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const text = String((item as { text?: unknown }).text ?? "").trim().slice(0, MAX_BUTTON_TITLE);
    const raw = String((item as { url?: unknown }).url ?? "").trim();
    if (!text || !raw) continue;
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    out.push({ text, url: url.toString() });
    if (out.length === MAX_PRIVATE_BUTTONS) break;
  }
  return out;
}
