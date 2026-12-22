import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  commentAutoReply: { findFirst: vi.fn() },
  commentFlowJob: { create: vi.fn(async (_args: { data: { runAt: Date } & Record<string, unknown> }) => ({})), findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  socialConnection: { findUnique: vi.fn() },
}));
const rateMock = vi.hoisted(() => ({ isRateLimited: vi.fn(async () => false), recordRateLimitEvent: vi.fn(async () => {}) }));
const sendMock = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/rateLimit", () => rateMock);
vi.mock("@/lib/crypto", () => ({ decryptSecret: (v: string) => v, safeEqual: () => true }));
vi.mock("@/lib/metaComments", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/metaComments")>()), sendFlowMessage: sendMock }));
const { handleFlowPostback, runDueFlowJobs } = await import("./commentAutoReply");

const connection = { businessId: "biz1", fbPageId: "page1", pageAccessToken: "tok" };
const RULE = "cmrule123456789";
const tap = (index = 1, mid = "m1") => ({ where: { fbPageId: "page1" }, network: "instagram" as const, senderId: "user9", mid, payload: `cf:${RULE}:${index}` });
const rule = (flowSteps: unknown) => ({ id: RULE, businessId: "biz1", flowSteps });

beforeEach(() => {
  vi.clearAllMocks();
  rateMock.isRateLimited.mockResolvedValue(false);
});
afterEach(() => vi.useRealTimers());

describe("comment flow delivery", () => {
  it("sends the next message to the person who tapped, with its own next button", async () => {
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [{ text: "Sigue", next: true }] }, { text: "Tres", buttons: [] }]));
    expect(await handleFlowPostback(connection, tap())).toBe("sent");
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock).toHaveBeenCalledWith(expect.objectContaining({ recipientId: "user9", text: "Dos", flow: { ruleId: RULE, nextIndex: 2 } }));
  });

  it("answers each tap once", async () => {
    rateMock.isRateLimited.mockResolvedValue(true);
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [] }]));
    expect(await handleFlowPostback(connection, tap())).toBe("duplicate");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("waits a short pause before sending", async () => {
    vi.useFakeTimers();
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [], delay: 5 }]));
    const done = handleFlowPostback(connection, tap());
    await vi.advanceTimersByTimeAsync(4000);
    expect(sendMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await done).toBe("sent");
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("queues a long pause instead of waiting for it", async () => {
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [], delay: 3600 }]));
    expect(await handleFlowPostback(connection, tap())).toBe("scheduled");
    expect(sendMock).not.toHaveBeenCalled();
    const data = prismaMock.commentFlowJob.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ businessId: "biz1", ruleId: RULE, recipientId: "user9", stepIndex: 1, network: "instagram" });
    expect(data.runAt.getTime() - Date.now()).toBeGreaterThan(3500 * 1000);
  });

  it("goes on by itself when a message is marked to, without a tap button", async () => {
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(
      rule([{ text: "Dos", buttons: [{ text: "Web", url: "https://a.com/" }], auto: true }, { text: "Tres", buttons: [] }]),
    );
    expect(await handleFlowPostback(connection, tap())).toBe("sent");
    expect(sendMock.mock.calls.map((c) => (c as unknown as [{ text: string }])[0].text)).toEqual(["Dos", "Tres"]);
    expect((sendMock.mock.calls[0] as unknown as [{ flow?: unknown }])[0].flow).toBeUndefined();
  });

  it("a queued message wakes up without waiting its pause again, then continues the chain", async () => {
    prismaMock.commentFlowJob.findMany.mockResolvedValue([{ id: "j1", businessId: "biz1", ruleId: RULE, network: "instagram", recipientId: "user9", stepIndex: 1, windowStart: new Date(), runAt: new Date(Date.now() - 1000) }]);
    prismaMock.commentFlowJob.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.socialConnection.findUnique.mockResolvedValue({ fbPageId: "page1", pageAccessToken: "tok" });
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [], delay: 3600, auto: true }, { text: "Tres", buttons: [] }]));
    expect(await runDueFlowJobs()).toBe(1);
    expect(sendMock).toHaveBeenCalledTimes(2);
    expect(prismaMock.commentFlowJob.update).toHaveBeenCalledWith({ where: { id: "j1" }, data: { status: "done", error: null } });
  });

  it("does not write after Meta's 24-hour window", async () => {
    prismaMock.commentFlowJob.findMany.mockResolvedValue([{ id: "j2", businessId: "biz1", ruleId: RULE, network: "instagram", recipientId: "user9", stepIndex: 1, windowStart: new Date(Date.now() - 25 * 3600 * 1000), runAt: new Date() }]);
    prismaMock.commentFlowJob.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.socialConnection.findUnique.mockResolvedValue({ fbPageId: "page1", pageAccessToken: "tok" });
    prismaMock.commentAutoReply.findFirst.mockResolvedValue(rule([{ text: "Dos", buttons: [] }]));
    await runDueFlowJobs();
    expect(sendMock).not.toHaveBeenCalled();
    expect(prismaMock.commentFlowJob.update).toHaveBeenCalledWith({ where: { id: "j2" }, data: { status: "failed", error: null } });
  });
});
