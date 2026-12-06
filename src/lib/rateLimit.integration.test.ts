import { afterAll, describe, expect, it } from "vitest";

// Against a real database, on purpose only: `RUN_DB_TESTS=1 npx vitest run rateLimit.integration`.
const enabled = !!process.env.RUN_DB_TESTS && !!process.env.DATABASE_URL;

describe.skipIf(!enabled)("reserveAttempt", () => {
  const key = `test-reserve:${Date.now()}`;
  afterAll(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.rateLimitAttempt.deleteMany({ where: { key: { startsWith: "test-reserve:" } } });
  });

  it("never lets more than `max` of many simultaneous attempts through", async () => {
    const { reserveAttempt } = await import("./rateLimit");
    const results = await Promise.all(Array.from({ length: 20 }, () => reserveAttempt(key, 5, 60_000)));
    expect(results.filter((r) => r.allowed).length).toBeLessThanOrEqual(5);
  });

  it("gives an attempt back when it turns out fine", async () => {
    const { reserveAttempt } = await import("./rateLimit");
    const own = `${key}:own`;
    for (let i = 0; i < 10; i++) {
      const a = await reserveAttempt(own, 2, 60_000);
      expect(a.allowed).toBe(true);
      await a.release();
    }
    const first = await reserveAttempt(own, 2, 60_000);
    const second = await reserveAttempt(own, 2, 60_000);
    const third = await reserveAttempt(own, 2, 60_000);
    expect([first.allowed, second.allowed, third.allowed]).toEqual([true, true, false]);
  });
});
