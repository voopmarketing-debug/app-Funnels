import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const update = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { conversation: { findUnique: (...a: unknown[]) => findUnique(...a), update: (...a: unknown[]) => update(...a) } } }));
vi.mock("@/lib/agent", () => ({ MAX_REPLY_ATTEMPTS: 3, alertReplyGaveUp: vi.fn(), replyToConversation: vi.fn() }));

import { answerPendingAfterResume } from "./replyRecovery";

const chat = (over: Record<string, unknown> = {}) => ({
  aiPaused: false,
  messagesPausedAt: null,
  archivedAt: null,
  business: { agent: { enabled: true } },
  stage: { pipeline: { aiEnabled: true } },
  ...over,
});

describe("answerPendingAfterResume", () => {
  beforeEach(() => {
    findUnique.mockReset();
    update.mockReset();
    update.mockResolvedValue({});
  });

  it("goes for the unanswered message when the chat is handed back to the AI", async () => {
    findUnique.mockResolvedValueOnce(chat()).mockResolvedValueOnce(null);
    await answerPendingAfterResume("c1");
    // retryConversationNow starts by resetting the attempts, so the recovery ran.
    expect(update).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["still paused for the AI", { aiPaused: true }],
    ["messages paused", { messagesPausedAt: new Date() }],
    ["archived", { archivedAt: new Date() }],
    ["agent off", { business: { agent: { enabled: false } } }],
    ["agent never set up", { business: { agent: null } }],
    ["funnel AI off", { stage: { pipeline: { aiEnabled: false } } }],
  ])("stays quiet when %s", async (_name, over) => {
    findUnique.mockResolvedValueOnce(chat(over));
    await answerPendingAfterResume("c1");
    expect(update).not.toHaveBeenCalled();
  });

  it("ignores a chat that does not exist", async () => {
    findUnique.mockResolvedValueOnce(null);
    await answerPendingAfterResume("c1");
    expect(update).not.toHaveBeenCalled();
  });
});
