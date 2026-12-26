import { prisma } from "@/lib/prisma";

export type BroadcastReply = { conversationId: string; name: string | null; phone: string };

/** Who wrote back after getting each broadcast. Counted from the moment that person was sent the message. */
export async function broadcastReplies(businessId: string, broadcastIds: string[]): Promise<Map<string, BroadcastReply[]>> {
  const byBroadcast = new Map<string, BroadcastReply[]>();
  if (broadcastIds.length === 0) return byBroadcast;
  const rows = await prisma.$queryRaw<{ broadcastId: string; conversationId: string; name: string | null; phone: string }[]>`
    SELECT DISTINCT m."broadcastId", c."id" AS "conversationId", c."customerName" AS "name", c."customerPhone" AS "phone"
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    WHERE c."businessId" = ${businessId}
      AND m."broadcastId" = ANY(${broadcastIds})
      AND EXISTS (
        SELECT 1 FROM "Message" r
        WHERE r."conversationId" = m."conversationId" AND r."role" = 'CUSTOMER' AND r."createdAt" > m."createdAt"
      )`;
  for (const { broadcastId, ...person } of rows) byBroadcast.set(broadcastId, [...(byBroadcast.get(broadcastId) ?? []), person]);
  return byBroadcast;
}
