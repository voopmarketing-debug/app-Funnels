import { describe, expect, it } from "vitest";
import { MAX_CUSTOM_DAYS, parseCustomRange } from "./dateRanges";
import { resolveDateRange } from "./analytics";

describe("parseCustomRange", () => {
  const today = "2026-12-05";
  it("takes valid days as they come", () => {
    expect(parseCustomRange("2026-11-01", "2026-11-15", today)).toEqual({ since: "2026-11-01", until: "2026-11-15" });
  });
  it("needs both days and a real date", () => {
    expect(parseCustomRange(undefined, "2026-11-15", today)).toBeNull();
    expect(parseCustomRange("2026-11-01", "mañana", today)).toBeNull();
    expect(parseCustomRange("2026-13-45", "2026-11-15", today)).toBeNull();
  });
  it("swaps them when reversed and never goes past today", () => {
    expect(parseCustomRange("2026-12-01", "2026-11-20", today)).toEqual({ since: "2026-11-20", until: "2026-12-01" });
    expect(parseCustomRange("2026-12-01", "2027-01-30", today)).toEqual({ since: "2026-12-01", until: "2026-12-05" });
  });
  it("cuts a range longer than the limit, keeping the end", () => {
    const r = parseCustomRange("2025-01-01", "2026-12-05", today)!;
    expect(r.until).toBe("2026-12-05");
    expect((Date.parse(`${r.until}T00:00:00Z`) - Date.parse(`${r.since}T00:00:00Z`)) / 86_400_000 + 1).toBe(MAX_CUSTOM_DAYS);
  });
});

describe("resolveDateRange with picked days", () => {
  it("covers from the start of the first day to the end of the last", () => {
    const { since, until } = resolveDateRange({ since: "2026-11-01", until: "2026-11-03" }, new Date("2026-12-05T12:00:00Z"));
    expect(since.toISOString()).toBe("2026-11-01T00:00:00.000Z");
    expect(until.toISOString()).toBe("2026-11-04T00:00:00.000Z");
  });
});
