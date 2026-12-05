import { prisma } from "@/lib/prisma";

/**
 * Notes that a contact opened a link of a flow and returns where it goes (null
 * if the link no longer exists). A contact is counted once per link. The click
 * is only attributed when the chat belongs to the flow's own business; the
 * redirect works either way.
 */
export async function registerFlowLinkClick(linkId: string, conversationId: string): Promise<string | null> {
  const link = await prisma.automationLink.findUnique({ where: { id: linkId }, select: { id: true, url: true, automationId: true, automation: { select: { businessId: true } } } });
  if (!link || !/^https?:\/\//i.test(link.url)) return null;
  try {
    const conversation = await prisma.conversation.findFirst({ where: { id: conversationId, businessId: link.automation.businessId }, select: { id: true } });
    if (conversation) {
      const already = await prisma.automationEvent.findFirst({ where: { automationId: link.automationId, conversationId, kind: "click", label: link.url }, select: { id: true } });
      if (!already) await prisma.automationEvent.create({ data: { automationId: link.automationId, conversationId, kind: "click", label: link.url } });
    }
  } catch (err) {
    // Counting is best effort: the person opening the link is waiting.
    console.error("Failed to log flow link click:", err);
  }
  return link.url;
}
