import { prisma } from "@/lib/prisma";
import { resolveDateRange } from "@/lib/analytics";
import type { RangeInput } from "@/lib/dateRanges";

export type FunnelStep = { key: "wrote" | "talked" | "booked" | "bought"; count: number };

type Contact = { customerMessages: number; booked: boolean; bought: boolean };

/**
 * What became of the people who wrote for the first time in the period: how many answered back, booked and bought.
 * Someone further along counts in every step before it (a buyer talked to you), so each step is never bigger than the
 * previous one, except booking: a sale without an appointment does not count as a booking.
 */
export function funnelSteps(contacts: Contact[]): FunnelStep[] {
  return [
    { key: "wrote", count: contacts.length },
    { key: "talked", count: contacts.filter((c) => c.customerMessages >= 2 || c.booked || c.bought).length },
    { key: "booked", count: contacts.filter((c) => c.booked).length },
    { key: "bought", count: contacts.filter((c) => c.bought).length },
  ];
}

/** With fewer people than this, one more or less changes the percentage too much to call it good or bad. */
export const ENOUGH_TO_JUDGE = 10;

/** The step where most people stay behind, or null when nobody does. */
export function biggestDrop(steps: FunnelStep[]): { from: FunnelStep; to: FunnelStep; lost: number } | null {
  let worst: { from: FunnelStep; to: FunnelStep; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].count - steps[i].count;
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { from: steps[i - 1], to: steps[i], lost };
  }
  return worst;
}

export async function getCustomerFunnel(businessId: string, range: RangeInput, now = new Date()): Promise<FunnelStep[]> {
  const { since, until } = resolveDateRange(range, now);
  const rows = await prisma.conversation.findMany({
    where: { businessId, createdAt: { gte: since, lt: until } },
    select: { appointmentAt: true, _count: { select: { sales: true, messages: { where: { role: "CUSTOMER" } } } } },
  });
  return funnelSteps(rows.map((r) => ({ customerMessages: r._count.messages, booked: !!r.appointmentAt, bought: r._count.sales > 0 })));
}
