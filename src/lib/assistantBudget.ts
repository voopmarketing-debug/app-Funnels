import type { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ASSISTANT_MONTHLY_BUDGET_USD } from "@/lib/plans";

// The monthly dollar budget of the assistant (and the flow drafts) for an
// account: what its lines spent on AiUsage kind ASSISTANT since the first of
// the month (UTC, like the plan counters). The agency is never limited.

const monthStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export async function assistantBudgetState(businessId: string, planTier: PlanTier): Promise<{ used: number; limit: number; exceeded: boolean }> {
  const owner = await prisma.membership.findFirst({ where: { businessId, role: "OWNER" }, select: { userId: true } });
  const lines = owner ? await prisma.membership.findMany({ where: { userId: owner.userId, role: "OWNER" }, select: { businessId: true } }) : [];
  const ids = lines.length > 0 ? lines.map((l) => l.businessId) : [businessId];
  const sum = await prisma.aiUsage.aggregate({ _sum: { costUsd: true }, where: { businessId: { in: ids }, kind: "ASSISTANT", createdAt: { gte: monthStart() } } });
  const used = sum._sum.costUsd ?? 0;
  const limit = ASSISTANT_MONTHLY_BUDGET_USD[planTier];
  return { used, limit, exceeded: used >= limit };
}

export const ASSISTANT_BUDGET_MESSAGE = "Tu cuenta ya usó el cupo del asistente de este mes. Se renueva el día 1 y mientras tanto tu agente de WhatsApp sigue respondiendo. Si lo necesitas antes, escríbenos.";
