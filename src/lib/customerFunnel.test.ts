import { describe, expect, it } from "vitest";
import { biggestDrop, funnelSteps } from "./customerFunnel";

const c = (customerMessages: number, booked = false, bought = false) => ({ customerMessages, booked, bought });

describe("funnelSteps", () => {
  it("counts each contact in the steps it reached", () => {
    expect(funnelSteps([c(1), c(3), c(2, true), c(5, true, true)]).map((s) => s.count)).toEqual([4, 3, 2, 1]);
  });
  it("a contact added by hand who bought still talked to you", () => {
    expect(funnelSteps([c(0, false, true)]).map((s) => s.count)).toEqual([1, 1, 0, 1]);
  });
  it("is all zeros without contacts", () => {
    expect(funnelSteps([]).map((s) => s.count)).toEqual([0, 0, 0, 0]);
  });
});

describe("biggestDrop", () => {
  it("finds where most people stay behind", () => {
    const d = biggestDrop(funnelSteps([c(1), c(3), c(3), c(3), c(2, true)]));
    expect([d?.from.key, d?.to.key, d?.lost]).toEqual(["talked", "booked", 3]);
  });
  it("is null when nobody is lost", () => {
    expect(biggestDrop(funnelSteps([c(2, true, true)]))).toBeNull();
    expect(biggestDrop(funnelSteps([]))).toBeNull();
  });
});
