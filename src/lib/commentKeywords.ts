// The words that trigger an automatic reply to comments. Pure on purpose: the
// editor (a client component) and the server use the same rules.

/** Lower-case, no accents, single spaces: "¡Quiero INFO!" → "¡quiero info!". */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export const MAX_KEYWORDS = 20;

/** "Info, precio\nCUÁNTO vale" → ["info", "precio", "cuanto vale"]. */
export function parseKeywords(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[,\n;]/)) {
    const k = normalizeText(raw).replace(/^#/, "").slice(0, 60);
    if (k && !out.includes(k)) out.push(k);
  }
  return out.slice(0, MAX_KEYWORDS);
}
