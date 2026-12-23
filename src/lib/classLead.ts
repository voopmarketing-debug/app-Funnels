import { prisma } from "@/lib/prisma";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { decryptSecret } from "@/lib/crypto";
import { sendWhatsAppTextMessage } from "@/lib/whatsapp";
import { escapeHtml } from "@/lib/htmlEscape";

// The free class: /clase (name + email) → a WhatsApp chat with the agency's agent → /clase/ver (the class).
// The person's code travels in the WhatsApp message, which is how the chat is matched with the form.

/** Seconds of the class that open the plans below the video. */
export const CLASS_GATE_SECONDS = 180;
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

export function classWhatsAppLink(name: string, code: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const text = `Hola, soy ${first}. Quiero ver la clase gratuita. Mi código: ${code}`;
  return `https://wa.me/${classWhatsAppNumber()}?text=${encodeURIComponent(text)}`;
}

export const classWatchUrl = (code: string) => `${CLASS_ORIGIN}/clase/ver?c=${code}`;

/** The code inside a WhatsApp message ("... Mi código: K7M2QX"), or null. */
export function codeInMessage(text: string): string | null {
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

export function classGreeting(name: string, code: string): string {
  const first = firstName(name);
  return [
    `Hola${first ? ` ${first}` : ""} 👋`,
    "",
    "¿Cuántas veces te escribió un cliente y, cuando por fin le respondiste, ya le había comprado a otro?",
    "",
    "En esta clase quiero enseñarte cómo tener un sistema de ventas que venda por ti: que atienda a tus clientes a cualquier hora, y que te diga qué necesitan y qué puedes mejorar.",
    "",
    "Lo vas a ver funcionando, paso a paso, dentro de la plataforma:",
    ...CLASS_LESSONS.map((item) => `✅ ${item}`),
    "",
    "Mira tu clase aquí:",
    classWatchUrl(code),
    "",
    "Tu negocio puede vender mientras tú descansas. Empieza hoy.",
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
<p style="margin:0 0 16px">Tu negocio puede vender mientras tú descansas. Empieza hoy.</p>
<p style="margin:0 0 24px">Un abrazo,<br>Funnels Labs</p>
<p style="margin:0;font-size:13px;color:#666">Si el botón no abre, copia este link: ${escapeHtml(url)}</p>
</div>`;
  return { subject: `${first ? `${first}, quiero` : "Quiero"} enseñarte a vender sin estar pegado al celular`, html };
}

/**
 * A first message that carries a class code, sent to the agency's own WhatsApp: links the chat with the form (name,
 * email, tag), greets the person and shares the class link. Returns true when it answered (the AI then stays out of
 * that one message); anything else goes on as usual.
 */
export async function handleClassLeadMessage(params: {
  business: { id: string; wabaPhoneNumberId: string | null; wabaAccessToken: string | null };
  conversation: { id: string; customerName: string | null; customerEmail: string | null; tags: string[]; notes: string | null };
  text: string;
  to: string;
}): Promise<boolean> {
  const code = codeInMessage(params.text);
  if (!code || !params.business.wabaPhoneNumberId || !params.business.wabaAccessToken) return false;
  if ((await agencyBusinessId()) !== params.business.id) return false;
  const lead = await prisma.classLead.findUnique({ where: { code } });
  if (!lead) return false;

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
  if (alreadyGreeted) return true;

  const text = classGreeting(lead.name, lead.code);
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
