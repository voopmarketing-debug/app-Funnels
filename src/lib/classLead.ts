import { prisma } from "@/lib/prisma";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { decryptSecret } from "@/lib/crypto";
import { sendWhatsAppTextMessage, verifyWabaConnection } from "@/lib/whatsapp";
import { escapeHtml } from "@/lib/htmlEscape";
import { CLASS_BONUS_GUIDE_URL, CLASS_BONUS_PROMPT_URL } from "@/lib/landingContent";

// The free class: /clase (name + email) → a WhatsApp chat with the agency's agent → /clase/ver (the class).
// The person's code travels in the WhatsApp message, which is how the chat is matched with the form.

/** Seconds of the class that must be watched before the plans appear below the video (5 minutes). */
export const CLASS_GATE_SECONDS = 300;
export const CLASS_ORIGIN = "https://funnelslabs.app";
/** The WhatsApp the registration sends people to: the agent's number (CLASE_WHATSAPP_NUMBER), else the support one. */
export function classWhatsAppNumber(): string {
  return (process.env.CLASE_WHATSAPP_NUMBER ?? "").replace(/\D/g, "") || "573001680375";
}

// No 0/O/1/I/L: the code is read aloud and retyped.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function newClassCode(random: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]).join("");
}

export const isClassCode = (v: unknown): v is string => typeof v === "string" && /^[A-HJ-NP-Z2-9]{6}$/.test(v);

// The code travels INSIDE the prefilled message as invisible characters (zero-width), so the person sees only
// "Hola, quiero mi acceso a la clase gratuita" and we still know which form it came from. If WhatsApp or the person
// strips them, the message is still recognised by its words (see handleClassLeadMessage).
const ZERO = "\u200b";
const ONE = "\u200c";
const MARK = "\u200d";

export function encodeInvisibleCode(code: string): string {
  const bits = Array.from(code).map((ch) => CODE_ALPHABET.indexOf(ch).toString(2).padStart(5, "0")).join("");
  return MARK + Array.from(bits, (b) => (b === "1" ? ONE : ZERO)).join("");
}

export function decodeInvisibleCode(text: string): string | null {
  const m = new RegExp(`${MARK}([${ZERO}${ONE}]{30})`).exec(text);
  if (!m) return null;
  let code = "";
  for (let i = 0; i < 30; i += 5) {
    const idx = parseInt(Array.from(m[1].slice(i, i + 5), (c) => (c === ONE ? "1" : "0")).join(""), 2);
    if (idx >= CODE_ALPHABET.length) return null;
    code += CODE_ALPHABET[idx];
  }
  return code;
}

export const CLASS_REQUEST_TEXT = "Hola, quiero mi acceso a la clase gratuita";

/** A message that asks for the class, with or without its hidden code. */
export const isClassRequest = (text: string) => /acceso a la clase gratuita/i.test(text);

export function buildClassWhatsAppLink(number: string, code: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(CLASS_REQUEST_TEXT + encodeInvisibleCode(code))}`;
}

export function classWhatsAppLink(code: string): string {
  return buildClassWhatsAppLink(classWhatsAppNumber(), code);
}

let agentNumberCache: { value: string; at: number } | null = null;

/**
 * The number of our own agent: the WhatsApp connected to the agency's business in the platform (asked to Meta, kept
 * six hours). Only if that can't be read does it fall back to CLASE_WHATSAPP_NUMBER or the support number.
 */
export async function agencyClassWhatsAppNumber(): Promise<string> {
  if (agentNumberCache && Date.now() - agentNumberCache.at < 6 * 60 * 60 * 1000) return agentNumberCache.value;
  try {
    const id = await agencyBusinessId();
    if (id) {
      const biz = await prisma.business.findUnique({ where: { id }, select: { wabaPhoneNumberId: true, wabaAccessToken: true } });
      if (biz?.wabaPhoneNumberId && biz.wabaAccessToken) {
        const check = await verifyWabaConnection({ phoneNumberId: biz.wabaPhoneNumberId, accessToken: decryptSecret(biz.wabaAccessToken) });
        const digits = check.ok ? (check.displayPhoneNumber ?? "").replace(/\D/g, "") : "";
        if (digits.length >= 8) {
          agentNumberCache = { value: digits, at: Date.now() };
          return digits;
        }
      }
    }
  } catch (err) {
    console.error("[clase] could not read the agent's WhatsApp number:", err instanceof Error ? err.message : err);
  }
  return classWhatsAppNumber();
}

/** The class page; with the person's code when we know it, so their progress is counted. */
export const classWatchUrl = (code?: string | null) => (code ? `${CLASS_ORIGIN}/clase/ver?c=${code}` : `${CLASS_ORIGIN}/clase/ver`);

/** The person's code inside a WhatsApp message: hidden in the text, or written out ("... código: K7M2QX") by an older link. */
export function codeInMessage(text: string): string | null {
  const hidden = decodeInvisibleCode(text);
  if (hidden && isClassCode(hidden)) return hidden;
  const m = /c[oó]digo\s*[:\-]?\s*([A-Za-z0-9]{6})\b/i.exec(text);
  const code = m?.[1].toUpperCase();
  return code && isClassCode(code) ? code : null;
}

/** What the class shows, worded as lessons ("Cómo ...") for the email and the WhatsApp greeting. */
const CLASS_LESSONS = [
  "Cómo vender 24/7 con tu agente, incluso cuando duermes",
  "Cómo crear tu sitio web",
  "Cómo tener a todos tus clientes organizados en tu CRM",
  "Cómo tener tu asistente personalizado",
  "Cómo automatizar flujos que atraen más clientes",
  "Cómo medir tus campañas y saber qué mejorar",
];

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";

export function classGreeting(name: string, code?: string | null): string {
  const first = firstName(name);
  return [
    `¡Hola${first ? ` ${first}` : ""}! 🙌 Aquí tienes tu clase:`,
    classWatchUrl(code),
    "",
    "Y tus bonos:",
    `• Guía de 12 skills para tu negocio: ${CLASS_BONUS_GUIDE_URL}`,
    `• Prompt maestro para crear tu página web con Claude: ${CLASS_BONUS_PROMPT_URL}`,
    "",
    "Quedo atento: cuando la veas, cuéntame qué te pareció y te ayudo a armar el sistema de ventas de tu negocio.",
  ].join("\n");
}

/** The email that goes out the moment someone leaves their name and email: the experience of the class and the link. */
export function classWelcomeEmail(name: string, code: string): { subject: string; html: string } {
  const first = firstName(name);
  const url = classWatchUrl(code);
  const items = CLASS_LESSONS.map((item) => `<li style="margin:0 0 8px">${escapeHtml(item)}</li>`).join("");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111;font-size:16px;line-height:1.55">
<p style="margin:0 0 16px">Hola${first ? ` ${escapeHtml(first)}` : ""},</p>
<p style="margin:0 0 16px">¿Cuántas veces te escribió un cliente y, cuando por fin le respondiste, ya le había comprado a otro?</p>
<p style="margin:0 0 16px">En esta clase quiero enseñarte cómo tener un sistema de ventas que venda por ti: que atienda a tus clientes a cualquier hora, y que te diga qué necesitan y qué puedes mejorar.</p>
<p style="margin:0 0 8px">Lo vas a ver funcionando, paso a paso, dentro de la plataforma:</p>
<ul style="margin:0 0 24px;padding-left:20px">${items}</ul>
<p style="margin:0 0 24px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#b5ff2b;color:#0a0a0a;font-weight:700;text-decoration:none;padding:14px 26px;border-radius:999px">Ver mi clase ahora</a></p>
<p style="margin:0 0 8px"><strong>Y por registrarte, tus dos bonos:</strong></p>
<p style="margin:0 0 6px">1. Una guía con 12 skills para tu negocio, listas para pegar en Claude: contenido, videos, anuncios, ventas, servicio al cliente, precios y más. <a href="${escapeHtml(CLASS_BONUS_GUIDE_URL)}" style="color:#111;font-weight:700">Descargar la guía</a></p>
<p style="margin:0 0 16px">2. El prompt maestro para crear la página web de tu nicho con Claude, el mismo que usaremos en la clase. <a href="${escapeHtml(CLASS_BONUS_PROMPT_URL)}" style="color:#111;font-weight:700">Abrir el prompt</a></p>
<p style="margin:0 0 16px">Tu negocio puede vender mientras tú descansas. Empieza hoy.</p>
<p style="margin:0 0 24px">Un abrazo,<br>Funnels Labs</p>
<p style="margin:0;font-size:13px;color:#666">Si el botón no abre, copia este link: ${escapeHtml(url)}</p>
</div>`;
  return { subject: `${first ? `${first}, quiero` : "Quiero"} enseñarte a vender sin estar pegado al celular`, html };
}

/**
 * A first message that carries a class code, sent to the agency's own WhatsApp: links the chat with the form (name,
 * email, tag) and then lets OUR AGENT answer it like any other message: it has the class link in its instructions.
 * The old automatic greeting with the link only goes out when CLASE_SALUDO_AUTOMATICO=1. Returns true only when that
 * greeting answered (the AI then stays out of that one message).
 */
export async function handleClassLeadMessage(params: {
  business: { id: string; wabaPhoneNumberId: string | null; wabaAccessToken: string | null };
  conversation: { id: string; customerName: string | null; customerEmail: string | null; tags: string[]; notes: string | null };
  text: string;
  to: string;
}): Promise<boolean> {
  const code = codeInMessage(params.text);
  const autoGreeting = process.env.CLASE_SALUDO_AUTOMATICO === "1";
  if (!(code || isClassRequest(params.text)) || !params.business.wabaPhoneNumberId || !params.business.wabaAccessToken) return false;
  if ((await agencyBusinessId()) !== params.business.id) return false;
  const lead = code ? await prisma.classLead.findUnique({ where: { code } }) : null;

  let name = params.conversation.customerName ?? "";
  if (lead) {
    name = lead.name;
    const alreadyGreeted = lead.conversationId === params.conversation.id;
    await prisma.classLead.update({ where: { id: lead.id }, data: { conversationId: params.conversation.id } });
    await prisma.conversation.update({
      where: { id: params.conversation.id },
      data: {
        customerName: lead.name,
        customerEmail: lead.email,
        tags: Array.from(new Set([...params.conversation.tags, "Clase gratuita"])),
        notes: [params.conversation.notes, `Se registró para la clase gratuita (${lead.email}).`].filter(Boolean).join("\n\n"),
      },
    });
    // The same message sent twice (an edited retry) is greeted once.
    if (alreadyGreeted) return autoGreeting;
  } else {
    // Asked for the class without its hidden code (the characters were stripped): tagged by its words. Asking a second
    // time goes to the agent as any other message.
    if (params.conversation.tags.includes("Clase gratuita")) return false;
    await prisma.conversation.update({ where: { id: params.conversation.id }, data: { tags: [...params.conversation.tags, "Clase gratuita"] } });
  }
  if (!autoGreeting) return false;

  const text = classGreeting(name, lead?.code);
  const { messageId } = await sendWhatsAppTextMessage({
    phoneNumberId: params.business.wabaPhoneNumberId,
    accessToken: decryptSecret(params.business.wabaAccessToken),
    to: params.to,
    text,
  });
  await prisma.message.create({ data: { conversationId: params.conversation.id, role: "AGENT", content: text, whatsappMsgId: messageId } });
  await prisma.conversation.update({ where: { id: params.conversation.id }, data: { lastMessageAt: new Date() } });
  return true;
}
