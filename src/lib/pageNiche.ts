import { NICHES } from "@/lib/nicheTemplates";

// Which kind of business a page is for, read from its own words. Only used to file a page in the library: when the
// words do not say it clearly the answer is null, and its owner picks the niche.

const WORDS: Record<string, RegExp> = {
  odontologos: /\b(odontolog\w*|dental\w*|dentist\w*|dientes?|ortodonci\w*|sonrisas?|implantes? dentales?|carillas?|brackets?|blanqueamiento)\b/g,
  esteticas: /\b(esteticas?|estetico|botox|facial(?:es)?|depilaci\w*|spa|lash|pestanas|cejas|skincare|peluqueri\w*|salon de belleza|masajes?|acido hialuronico)\b/g,
  contadores: /\b(contador\w*|contab\w*|tributari\w*|impuestos?|declaraci\w* de renta|dian|nomina|facturacion electronica|revisor\w* fiscal)\b/g,
  abogados: /\b(abogad\w*|legal(?:es)?|juridic\w*|bufete|demandas?|litigi\w*|divorcios?|derecho (?:penal|laboral|civil|de familia))\b/g,
  psicologos: /\b(psicolog\w*|terapias?|terapeut\w*|ansiedad|salud mental|depresion|autoestima)\b/g,
  veterinarias: /\b(veterinari\w*|mascotas?|perros?|gatos?|cachorr\w*|peludos?)\b/g,
  gimnasios: /\b(gimnasios?|gym|fitness|entrena\w*|crossfit|pesas|rutinas?)\b/g,
  inmobiliarias: /\b(inmobiliari\w*|apartamentos?|inmuebles?|arriendos?|bienes raices|propiedades|finca raiz|constructora)\b/g,
};

/** The page's visible words, without code: lower case and no accents. */
export function pageWords(html: string): string {
  return html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/** The niche (an id of NICHES) a page speaks about, or null when it is not clear. The title counts more. */
export function guessNiche(title: string, html: string): string | null {
  const body = pageWords(html);
  const head = pageWords(`${title} ${/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? ""}`);
  const scores = NICHES.map((n) => {
    const re = WORDS[n.id];
    return { id: n.id, score: re ? (head.match(re)?.length ?? 0) * 5 + (body.match(re)?.length ?? 0) : 0 };
  }).sort((a, b) => b.score - a.score);
  const [first, second] = scores;
  return first.score >= 3 && first.score >= second.score * 1.5 ? first.id : null;
}

/**
 * The page of one business used by another: its WhatsApp and its booking page must be the new owner's, or their
 * customers would write to somebody else. `slugs`: the addresses of the pages of the business it comes from.
 */
export function withOwnContact(code: string, to: { whatsapp: string; agendaUrl: string | null; slugs: string[] }): string {
  const digits = to.whatsapp.replace(/\D/g, "");
  if (!digits) return code;
  const booking = to.agendaUrl ?? `https://wa.me/${digits}`;
  let out = code
    .replace(/(wa\.me\/)\+?\d{8,15}/gi, `$1${digits}`)
    .replace(/(whatsapp\.com\/send\/?\?(?:[^"'\s]*?&(?:amp;)?)?phone=)(?:\+|%2B)?\d{8,15}/gi, `$1${digits}`)
    .replace(/(whats?app\w*["']?\s*[:=]\s*["'`])\+?\d[\d\s-]{7,18}(["'`])/gi, `$1${digits}$2`)
    .replace(/(href=["']tel:)\+?[\d\s()-]{7,20}(["'])/gi, `$1+${digits}$2`);
  for (const slug of to.slugs) if (/^[a-z0-9-]+$/.test(slug)) out = out.replace(new RegExp(`https?://[a-z0-9.-]+/sitio/${slug}(?![a-z0-9-])[^"'\`\\s<>)]*`, "gi"), booking);
  return out;
}
