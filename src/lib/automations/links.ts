// Links inside a flow's message text, found so each can be routed through our
// own domain and counted (see io.ts and app/f/[linkId]/[conversationId]).

const URL_PATTERN = /https?:\/\/[^\s<>"]+/gi;
// A sentence's own punctuation is not part of the address ("…agenda.").
const TRAILING = /[.,;:!?)\]»”'’]+$/;

/** The distinct links in the text, without trailing punctuation. */
export function findLinks(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(URL_PATTERN)) found.add(match[0].replace(TRAILING, ""));
  return [...found].filter((u) => u.length > 8 && u.length <= 2000);
}

/** The text with each link replaced by what `replacement` returns for it (links it has no replacement for stay). */
export function replaceLinks(text: string, replacement: (url: string) => string | undefined): string {
  return text.replace(URL_PATTERN, (raw) => {
    const url = raw.replace(TRAILING, "");
    const tail = raw.slice(url.length);
    const next = replacement(url);
    return next ? `${next}${tail}` : raw;
  });
}
