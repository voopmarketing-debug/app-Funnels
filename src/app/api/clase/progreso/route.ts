import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIpFrom, overLimit } from "@/lib/abuseGuard";
import { CLASS_GATE_SECONDS, isClassCode } from "@/lib/classLead";
import { sendPushToBusiness } from "@/lib/push";

// How much of the class a registered person has watched: when they pass the minutes that open the plans, the chat is
// tagged «Vio la clase» and the team gets a notice (the moment to follow up).
const Body = z.object({ code: z.string(), seconds: z.number().int().min(0).max(36000), reached: z.boolean().optional() });

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!isClassCode(body.code)) return Response.json({ ok: false }, { status: 400 });
  if (await overLimit(`clase-progreso:${clientIpFrom(req.headers)}:${body.code}`, 30, 60 * 60 * 1000)) return Response.json({ ok: false }, { status: 429 });

  const lead = await prisma.classLead.findUnique({ where: { code: body.code } });
  if (!lead) return Response.json({ ok: true });
  // The page says when the plans opened (a short video opens them earlier than the usual minutes).
  const reached = body.reached === true || body.seconds >= CLASS_GATE_SECONDS;
  const firstTime = reached && !lead.reachedGateAt;
  await prisma.classLead.update({
    where: { id: lead.id },
    data: { watchedSeconds: Math.max(lead.watchedSeconds, body.seconds), ...(firstTime ? { reachedGateAt: new Date() } : {}) },
  });
  if (firstTime && lead.conversationId) {
    const conversation = await prisma.conversation.findUnique({ where: { id: lead.conversationId }, select: { id: true, businessId: true, tags: true } });
    if (conversation) {
      await prisma.conversation.update({ where: { id: conversation.id }, data: { tags: Array.from(new Set([...conversation.tags, "Vio la clase"])) } });
      await prisma.notification.create({
        data: { businessId: conversation.businessId, conversationId: conversation.id, type: "NEW_MESSAGE", message: `${lead.name} ya vio la clase y llegó a los planes: es buen momento para escribirle.` },
      });
      await sendPushToBusiness(conversation.businessId, {
        title: `${lead.name} vio la clase`,
        body: "Ya llegó a los planes. Escríbele.",
        url: `/dashboard/businesses/${conversation.businessId}/conversations/${conversation.id}`,
        tag: `clase-vio-${lead.id}`,
      }).catch((err) => console.error("[push] class progress push failed", err));
    }
  }
  return Response.json({ ok: true });
}
