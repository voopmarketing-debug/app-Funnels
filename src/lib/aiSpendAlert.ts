import { prisma } from "@/lib/prisma";
import { estimateCostUsd } from "@/lib/aiCost";
import { sendPushToUsers } from "@/lib/push";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/htmlEscape";
import { appHost } from "@/lib/trial";

// Tells the agency when one client account has spent a lot on AI (Claude,
// voice, images…) in the current month, so a surprise bill never arrives
// unseen. The client is NOT notified: these are the agency's costs.
// Each level is reported once per account per month.

export const AI_SPEND_ALERT_LEVELS_USD = [100, 250, 500];

/** The highest alert level that `spendUsd` has reached; null below the first. */
export function spendAlertLevel(spendUsd: number): number | null {
  let reached: number | null = null;
  for (const level of AI_SPEND_ALERT_LEVELS_USD) if (spendUsd >= level) reached = level;
  return reached;
}

function monthBounds(now: Date): { start: Date; end: Date; key: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start, end, key: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}` };
}

export type AiSpendResult = { accountsChecked: number; alertsSent: number };

export async function runAiSpendAlerts(now = new Date()): Promise<AiSpendResult> {
  const { start, end, key } = monthBounds(now);

  const replyRows = await prisma.$queryRaw<
    { businessId: string; model: string; input: bigint; output: bigint; cacheWrite: bigint; cacheRead: bigint }[]
  >`SELECT c."businessId", m."model",
      COALESCE(SUM(m."inputTokens"), 0) AS "input",
      COALESCE(SUM(m."outputTokens"), 0) AS "output",
      COALESCE(SUM(m."cacheCreationInputTokens"), 0) AS "cacheWrite",
      COALESCE(SUM(m."cacheReadInputTokens"), 0) AS "cacheRead"
    FROM "Message" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    WHERE m."model" IS NOT NULL AND m."createdAt" >= ${start} AND m."createdAt" < ${end}
    GROUP BY c."businessId", m."model"`;
  const usageRows = await prisma.aiUsage.groupBy({
    by: ["businessId"],
    where: { createdAt: { gte: start, lt: end } },
    _sum: { costUsd: true },
  });

  const spendByBusiness = new Map<string, number>();
  const add = (id: string, usd: number) => spendByBusiness.set(id, (spendByBusiness.get(id) ?? 0) + usd);
  for (const r of replyRows) {
    add(
      r.businessId,
      estimateCostUsd({
        model: r.model,
        inputTokens: Number(r.input),
        outputTokens: Number(r.output),
        cacheCreationInputTokens: Number(r.cacheWrite),
        cacheReadInputTokens: Number(r.cacheRead),
      }) ?? 0,
    );
  }
  for (const u of usageRows) add(u.businessId, u._sum.costUsd ?? 0);

  const ids = [...spendByBusiness.keys()];
  if (ids.length === 0) return { accountsChecked: 0, alertsSent: 0 };

  // One account = the owner with all their lines; a line with no owner stands alone.
  const memberships = await prisma.membership.findMany({
    where: { businessId: { in: ids }, role: { in: ["OWNER", "ADMIN"] } },
    select: { businessId: true, userId: true, role: true, user: { select: { name: true } }, business: { select: { name: true } } },
  });
  type Account = { key: string; name: string; spend: number; adminIds: Set<string> };
  const accounts = new Map<string, Account>();
  const ownerOf = new Map<string, { userId: string; name: string | null }>();
  for (const m of memberships) if (m.role === "OWNER") ownerOf.set(m.businessId, { userId: m.userId, name: m.user.name });
  for (const id of ids) {
    const owner = ownerOf.get(id);
    const accountKey = owner ? `u:${owner.userId}` : `b:${id}`;
    const businessName = memberships.find((m) => m.businessId === id)?.business.name ?? "Negocio";
    const acc = accounts.get(accountKey) ?? { key: accountKey, name: owner?.name || businessName, spend: 0, adminIds: new Set<string>() };
    acc.spend += spendByBusiness.get(id) ?? 0;
    for (const m of memberships) if (m.businessId === id && m.role === "ADMIN") acc.adminIds.add(m.userId);
    accounts.set(accountKey, acc);
  }

  let alertsSent = 0;
  for (const acc of accounts.values()) {
    const level = spendAlertLevel(acc.spend);
    if (level === null) continue;
    const settingKey = `ai-spend-alert:${key}:${acc.key}`;
    const done = await prisma.appSetting.findUnique({ where: { key: settingKey } });
    if (done && Number(done.value) >= level) continue;
    await prisma.appSetting.upsert({ where: { key: settingKey }, create: { key: settingKey, value: String(level) }, update: { value: String(level) } });

    const spend = Math.round(acc.spend);
    const title = `Gasto de IA alto: ${acc.name}`;
    const body = `${acc.name} ya lleva unos ${spend} USD de IA este mes (pasó de ${level} USD).`;
    await sendPushToUsers([...acc.adminIds], { title, body, url: "/dashboard/rentabilidad", tag: `ai-spend-${acc.key}` }).catch(() => {});
    const agencyEmail = process.env.AGENCY_ADMIN_EMAIL;
    if (agencyEmail) {
      await sendEmail({
        to: agencyEmail,
        subject: title,
        html: `<p>${escapeHtml(body)}</p><p>Revisa el detalle en <a href="https://${appHost()}/dashboard/rentabilidad">Rentabilidad</a>.</p>`,
      }).catch(() => false);
    }
    alertsSent++;
  }
  return { accountsChecked: accounts.size, alertsSent };
}

