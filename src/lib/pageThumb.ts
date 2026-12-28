// A picture that stands for a page in "Sitio web", taken from what the page already has. Phones show it instead of the
// page itself: drawing six whole pages at once (photos, clips, animations) is more than an iPhone lets one tab use, and
// Safari closes it.

const FILE = String.raw`[^"'\s()<>\\]+\.(?:jpe?g|png|webp|avif)(?:\?[^"'\s()<>\\]*)?`;
const FULL = new RegExp(`https://${FILE}`, "gi");
/** `hero: B + "hero.jpg"`, with `B = "https://…/"`: how many pages write their photos. */
const JOINED = new RegExp(String.raw`\b([A-Za-z_$][\w$]*)\s*\+\s*["'](${FILE})["']`, "g");
/** Not a photo of the business. */
const SMALL = /logo|icon|favicon|avatar|sprite|badge|flag/i;

function firstInCode(code: string): string | null {
  const found: { at: number; url: string }[] = [];
  for (const m of code.matchAll(FULL)) found.push({ at: m.index, url: m[0] });
  for (const m of code.matchAll(JOINED)) {
    const base = new RegExp(String.raw`\b${m[1].replace(/\$/g, "\\$")}\s*=\s*["'](https://[^"'\s<>\\]+)["']`).exec(code)?.[1];
    if (base && !/^https:/i.test(m[2])) found.push({ at: m.index, url: base + m[2] });
  }
  found.sort((a, b) => a.at - b.at);
  return (found.find((f) => !SMALL.test(f.url)) ?? found[0])?.url ?? null;
}

type Swap = { k?: unknown; u?: unknown; t?: unknown };

/** Null when the page has no photo. `templatePicture`: the ready picture of the template it was made from. */
export function pageThumb(page: { content: unknown; aiImageUrl?: string | null; logoUrl?: string | null }, templatePicture: string | null = null): string | null {
  const content = page.content as { fullHtml?: unknown; sections?: { type?: string; code?: unknown; swaps?: Swap[] }[] } | null;
  const html = content?.fullHtml ? content.sections?.find((s) => s.type === "html" && typeof s.code === "string" && s.code) : undefined;
  // An online store: the picture of its cover (the templates' ones are ours).
  const store = page.content as { store?: unknown; hero?: { image?: unknown } } | null;
  if (store?.store === 1) return typeof store.hero?.image === "string" ? store.hero.image : null;
  if (html) {
    const url = firstInCode(html.code as string);
    const swap = url && Array.isArray(html.swaps) ? html.swaps.find((s) => s.u === url && typeof s.t === "string" && !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(s.t)) : undefined;
    return (swap?.t as string | undefined) ?? url;
  }
  return page.aiImageUrl ?? firstInCode(JSON.stringify(content ?? "")) ?? templatePicture;
}
