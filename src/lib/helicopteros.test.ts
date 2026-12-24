import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The main page is one self-contained file (people save its HTML), so it carries its own copy of the script that the
// class page loads. This keeps the two equal.
describe("helicopteros.js", () => {
  it("is the same script in the class page and inside the main page", () => {
    const script = readFileSync("public/landing/helicopteros.js", "utf8").trim();
    expect(readFileSync("public/nueva/index.html", "utf8")).toContain(script);
  });
});
