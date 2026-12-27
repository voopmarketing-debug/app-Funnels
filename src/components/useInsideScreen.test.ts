import { describe, expect, it } from "vitest";
import { slideInside } from "./useInsideScreen";

describe("a menu on a phone", () => {
  it("slides until it is all on the screen", () => {
    expect(slideInside(-42, 214, 390)).toBe(52);
    expect(slideInside(200, 456, 390)).toBe(-76);
    expect(slideInside(100, 300, 390)).toBe(0);
    // Wider than the screen: its beginning is what shows.
    expect(slideInside(5, 500, 390)).toBe(5);
    expect(slideInside(40, 500, 390)).toBe(-30);
  });
});
