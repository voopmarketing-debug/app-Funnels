import { beforeEach, describe, expect, it, vi } from "vitest";

// "71 of every 100 book" with 7 new customers: three of the five appointments were of old ones.
const db = vi.hoisted(() => {
  const none = () => vi.fn(async () => [] as unknown[]);
  const zero = () => vi.fn(async () => 0);
  return {
    conversation: { count: zero(), findMany: none() },
    message: { findMany: none() },
    pipelineStage: { findMany: none() },
    websiteEvent: { count: zero(), groupBy: none() },
    websiteLead: { count: zero() },
    sale: { findMany: none(), aggregate: vi.fn(async () => ({ _sum: { amount: 0 } })) },
  };
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { getBusinessAnalytics } from "./analytics";
import { getSalesSummary } from "./salesMetrics";

const now = new Date("2026-12-29T15:00:00Z");
const day = new Date("2026-12-20T15:00:00Z");

describe("conversion rates", () => {
  beforeEach(() => vi.clearAllMocks());

  it("only counts the appointments of the customers of the period", async () => {
    type Args = { where: { appointmentAt?: unknown; createdAt?: unknown } };
    db.conversation.count.mockImplementation((async ({ where }: Args) => (where.appointmentAt ? 5 : where.createdAt ? 7 : 22)) as never);
    db.conversation.findMany.mockImplementation((async ({ where }: Args) => (where.createdAt ? Array.from({ length: 7 }, (_, i) => ({ createdAt: day, appointmentAt: i < 2 ? day : null })) : [])) as never);
    const a = await getBusinessAnalytics("b", "30d", now);
    expect([a.totalConversations, a.appointmentsBooked, a.newConversations, a.newConversationsBooked]).toEqual([22, 5, 7, 2]);
    expect(Math.round(a.appointmentConversionRate!)).toBe(29);
  });

  it("has no rate without new customers", async () => {
    db.conversation.count.mockResolvedValue(0);
    db.conversation.findMany.mockResolvedValue([]);
    expect((await getBusinessAnalytics("b", "30d", now)).appointmentConversionRate).toBeNull();
  });

  it("closes by people, not by sales", async () => {
    const sale = { id: "s", amount: 1000, currency: "COP", productName: null, quantity: 1, aiAssisted: false, closedAt: day, conversationId: "c", conversation: null };
    db.sale.findMany.mockResolvedValue([sale, sale, sale, sale]);
    db.conversation.count.mockImplementation((async ({ where }: { where: { sales?: unknown } }) => (where.sales ? 1 : 4)) as never);
    const s = await getSalesSummary("b", "30d", now);
    expect([s.count, s.newBuyers, s.newContacts, s.closeRate]).toEqual([4, 1, 4, 25]);
  });
});
