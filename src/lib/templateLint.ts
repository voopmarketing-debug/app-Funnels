import { convertTags } from "@/lib/templateTags";
import { checkTemplateVariables, variableCount } from "@/lib/templateVariables";

// A check of a WhatsApp template BEFORE it goes to Meta, for the usual reasons
// they reject one (variables badly placed, shortened links, promotion inside a
// "Utilidad" message, asking for sensitive data). It cannot promise approval —
// Meta decides — but it catches the avoidable rejections, which cost a day each.

export type TemplateLint = {
  /** Meta will refuse it: must be fixed before sending. */
  errors: string[];
  /** Promotion inside a Utility template: Meta recategorizes or rejects it. Blocks the assistant, only warns on the form. */
  promo: string[];
  /** Risky but allowed. */
  warnings: string[];
};

const SHORTENERS = /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|ow\.ly|is\.gd|rebrand\.ly|shorturl\.at)\b/i;
const SENSITIVE = /\b(contrase[ñn]a|cvv|cvc|clave\s+(?:del\s+)?cajero|pin\s+(?:de\s+)?(?:tu\s+)?tarjeta|n[úu]mero\s+de\s+tarjeta|tarjeta\s+de\s+cr[ée]dito|c[ée]dula\s+y\s+clave)\b/i;
const PROMO = /\b(ofertas?|descuentos?|promo(?:ci[óo]n(?:es)?)?|gratis|rebajas?|2x1|3x2|liquidaci[óo]n|aprovecha|[úu]ltimos?\s+(?:d[íi]as|cupos|unidades)|compra\s+ya|oferta\s+limitada|cupos?\s+limitados?|\d+\s?%\s?(?:de\s+)?(?:dto|descuento|off))\b/i;
const TRANSACTIONAL = /\b(cita|citas|reserva|reservaci[óo]n|pedido|compra|pago|factura|entrega|env[íi]o|confirmaci[óo]n|recordatorio|turno|consulta|sesi[óo]n|clase|solicitud|cotizaci[óo]n|n[úu]mero\s+de\s+orden)\b/i;
const EMOJI = /\p{Extended_Pictographic}/gu;

export function lintTemplate(input: { bodyText: string; category: "MARKETING" | "UTILITY"; buttons?: { text: string; url: string }[] }): TemplateLint {
  const out: TemplateLint = { errors: [], promo: [], warnings: [] };
  const typed = input.bodyText.trim();
  const converted = convertTags(typed);
  const body = converted.tags.length > 0 ? converted.body : typed;

  if (body.length > 1024) out.errors.push("El texto pasa de 1.024 letras: Meta no lo acepta.");
  if (converted.tags.length > 0) {
    const problem = checkTemplateVariables(body);
    if (problem) out.errors.push(problem);
  }
  if (/\{\{\s*\d+\s*\}\}\s*\{\{\s*\d+\s*\}\}/.test(body)) out.errors.push("No pongas dos variables pegadas: separa cada una con texto, por ejemplo «[nombre del lead], tu cita es el [fecha de la cita]».");

  const variables = variableCount(body);
  const words = body.replace(/\{\{\s*\d+\s*\}\}/g, " ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (variables > 5) out.errors.push("Tiene demasiadas variables (máximo 5): Meta suele rechazarlas.");
  else if (variables > 0 && words < variables * 3) out.errors.push("Tiene muchas variables para tan poco texto: Meta lo rechaza. Agrega más texto fijo o usa menos variables.");

  const links = [body, ...(input.buttons ?? []).map((b) => b.url)].join(" ");
  if (SHORTENERS.test(links)) out.errors.push("No uses enlaces acortados (bit.ly, tinyurl…): Meta los rechaza. Usa el enlace completo.");
  for (const b of input.buttons ?? []) if (!/^https:\/\//i.test(b.url)) out.errors.push(`El botón «${b.text}» debe llevar a un enlace que empiece con https://.`);
  if (SENSITIVE.test(body)) out.errors.push("No pidas contraseñas, claves ni datos de tarjeta por WhatsApp: Meta lo rechaza.");

  if (input.category === "UTILITY") {
    if (PROMO.test(body)) out.promo.push("Hay palabras de promoción (oferta, descuento, gratis…). Una plantilla de Utilidad solo informa de algo que el cliente ya hizo; con promoción Meta la pasa a Marketing o la rechaza. Si es una promoción, usa la categoría Marketing.");
    if (!TRANSACTIONAL.test(body)) out.warnings.push("Una plantilla de Utilidad debe hablar de algo que el cliente ya hizo o pidió (su cita, su pedido, su pago). Si no, Meta puede cambiarla a Marketing.");
  }

  const letters = body.split(/\s+/).filter((w) => w.replace(/[^\p{L}]/gu, "").length >= 4);
  const shouting = letters.filter((w) => w === w.toUpperCase()).length;
  if (letters.length >= 4 && shouting / letters.length > 0.3) out.warnings.push("Hay demasiadas palabras en MAYÚSCULAS: suena a spam y Meta puede rechazarlo.");
  if ((body.match(EMOJI) ?? []).length > 3) out.warnings.push("Tiene muchos emojis (más de 3): usa pocos.");
  if ((body.match(/!/g) ?? []).length > 2) out.warnings.push("Tiene demasiados signos de exclamación.");
  return out;
}
