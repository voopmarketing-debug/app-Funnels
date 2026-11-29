import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn(async () => []);
vi.mock("./prisma", () => ({ prisma: { socialConnection: { findMany } } }));
vi.mock("./rateLimit", () => ({ isRateLimited: vi.fn(async () => false), recordRateLimitEvent: vi.fn(async () => undefined) }));

describe("nudgeCommentAutoReplies", () => {
  beforeEach(() => {
    findMany.mockClear();
    vi.resetModules();
  });

  it("checks a business at most once per window and each business on its own", async () => {
    const { nudgeCommentAutoReplies } = await import("./commentAutoReply");
    await nudgeCommentAutoReplies(["b1"], 60_000);
    await nudgeCommentAutoReplies(["b1"], 60_000);
    expect(findMany).toHaveBeenCalledTimes(1);
    await nudgeCommentAutoReplies(["b1", "b2"], 60_000);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(findMany.mock.calls[1])).toContain("b2");
    expect(JSON.stringify(findMany.mock.calls[1])).not.toContain("b1");
  });
});
