import { describe, expect, it } from "vitest";
import { spendAlertLevel } from "@/lib/aiSpendAlert";
import { AI_REPLY_LIMITS } from "@/lib/plans";

describe("spendAlertLevel", () => {
  it("is null below the first level", () => {
    expect(spendAlertLevel(0)).toBeNull();
    expect(spendAlertLevel(99.9)).toBeNull();
  });
  it("returns the highest level reached", () => {
    expect(spendAlertLevel(100)).toBe(100);
    expect(spendAlertLevel(249)).toBe(100);
    expect(spendAlertLevel(250)).toBe(250);
    expect(spendAlertLevel(9999)).toBe(500);
  });
});

describe("AI reply limits", () => {
  it("no plan is unlimited", () => {
    for (const tier of ["STARTER", "PRO", "SCALE"] as const) expect(AI_REPLY_LIMITS[tier]).not.toBeNull();
  });
});
