import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.fn();
const findMany = vi.fn();
const aggregate = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { membership: { findFirst: (...a: unknown[]) => findFirst(...a), findMany: (...a: unknown[]) => findMany(...a) }, aiUsage: { aggregate: (...a: unknown[]) => aggregate(...a) } } }));

import { assistantBudgetState } from "./assistantBudget";

beforeEach(() => {
  findFirst.mockResolvedValue({ userId: "u1" });
  findMany.mockResolvedValue([{ businessId: "b1" }, { businessId: "b2" }]);
});

describe("assistantBudgetState", () => {
  it("adds up every line of the account and stays open under the plan's budget", async () => {
    aggregate.mockResolvedValue({ _sum: { costUsd: 3.2 } });
    const r = await assistantBudgetState("b1", "STARTER");
    expect(r).toEqual({ used: 3.2, limit: 5, exceeded: false });
    expect(aggregate.mock.calls[0][0].where.businessId.in).toEqual(["b1", "b2"]);
    expect(aggregate.mock.calls[0][0].where.kind).toBe("ASSISTANT");
  });

  it("closes at the budget, with a bigger one on higher plans", async () => {
    aggregate.mockResolvedValue({ _sum: { costUsd: 5 } });
    expect((await assistantBudgetState("b1", "STARTER")).exceeded).toBe(true);
    expect((await assistantBudgetState("b1", "PRO")).exceeded).toBe(false);
  });

  it("treats a month with no usage as zero", async () => {
    aggregate.mockResolvedValue({ _sum: { costUsd: null } });
    expect((await assistantBudgetState("b1", "PRO")).used).toBe(0);
  });
});
