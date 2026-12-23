import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIpFrom, overLimit } from "@/lib/abuseGuard";
import { classWelcomeEmail, classWhatsAppLink, newClassCode } from "@/lib/classLead";
import { sendEmail } from "@/lib/email";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { sendPushToBusiness } from "@/lib/push";

// Registration for the free class (landing /clase): name and email in, the WhatsApp link out.
const Body = z.object({
  nombre: z.string().trim().min(2).max(80),
  correo: z.string().trim().toLowerCase().email().max(160),
  website_url: z.string().max(200).optional().default(""),
});

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ ok: false, error: "Revisa tu nombre y tu correo." }, { status: 400 });
  }
  // A bot filled the hidden field: it "works", nothing is kept.
  if (body.website_url.trim()) return Response.json({ ok: true, url: "https://funnelslabs.app" });
  if (await overLimit(`clase-registro:${clientIpFrom(req.headers)}`, 8, 60 * 60 * 1000)) {
    return Response.json({ ok: false, error: "Intentaste muchas veces. Prueba en unos minutos." }, { status: 429 });
  }

  // The same email asking again keeps its code (and its chat), with the name as written now.
  const existing = await prisma.classLead.findFirst({ where: { email: body.correo }, orderBy: { createdAt: "asc" } });
  let lead = existing;
  if (existing) {
    if (existing.name !== body.nombre) lead = await prisma.classLead.update({ where: { id: existing.id }, data: { name: body.nombre } });
  } else {
    for (let attempt = 0; attempt < 5 && !lead; attempt++) {
      try {
        lead = await prisma.classLead.create({ data: { code: newClassCode(), name: body.nombre, email: body.correo } });
      } catch (err) {
        if (attempt === 4) throw err;
      }
    }
  }
  if (!lead) return Response.json({ ok: false, error: "No pudimos registrarte. Intenta de nuevo." }, { status: 500 });

  // The moment they leave their data: an email with what the class covers and the link (once per person).
  if (!existing) {
    const mail = classWelcomeEmail(lead.name, lead.code);
    after(() => sendEmail({ to: lead.email, subject: mail.subject, html: mail.html }).catch((err) => console.error("[clase] welcome email failed", err)));
  }
  if (!existing) {
    const businessId = await agencyBusinessId();
    if (businessId) {
      await sendPushToBusiness(businessId, { title: `Nuevo registro a la clase · ${lead.name}`, body: lead.email, url: `/dashboard/businesses/${businessId}/crm`, tag: `clase-${lead.id}` }).catch((err) => console.error("[push] class signup push failed", err));
    }
  }
  return Response.json({ ok: true, url: classWhatsAppLink(lead.name, lead.code) });
}
