import { describe, expect, it } from "vitest";
import { findLinks, replaceLinks } from "./links";

describe("links", () => {
  it("finds the links without the punctuation that closes the sentence", () => {
    expect(findLinks("Agenda aquí: https://a.com/agenda. O aquí (https://b.com/x?y=1), gracias")).toEqual(["https://a.com/agenda", "https://b.com/x?y=1"]);
    expect(findLinks("sin links")).toEqual([]);
    expect(findLinks("repetido https://a.com y https://a.com")).toEqual(["https://a.com"]);
  });

  it("replaces each link and keeps the punctuation after it", () => {
    const out = replaceLinks("Mira https://a.com/agenda. Y https://otro.com!", (u) => (u === "https://a.com/agenda" ? "https://t.co/1" : undefined));
    expect(out).toBe("Mira https://t.co/1. Y https://otro.com!");
  });
});
