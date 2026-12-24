import { describe, expect, it } from "vitest";
import { fillLevel, initial, templatePieces } from "./connectionScenes";

describe("connection card drawings", () => {
  it("keeps every stock bar visible and inside the card", () => {
    expect(fillLevel(0, 40)).toBe(10);
    expect(fillLevel(20, 40)).toBe(50);
    expect(fillLevel(40, 40)).toBe(100);
    expect(fillLevel(-3, 0)).toBe(10);
  });

  it("takes the first letter of a name, whatever it starts with", () => {
    expect(initial("ángela")).toBe("Á");
    expect(initial("  +57 300")).toBe("5");
    expect(initial("")).toBe("?");
  });

  it("shows a template's blanks by name", () => {
    expect(templatePieces("Hola {{1}},\n tu cita es {{2}}", ["nombre"])).toEqual([
      { text: "Hola ", tag: false },
      { text: "nombre", tag: true },
      { text: ", tu cita es ", tag: false },
      { text: "dato", tag: true },
    ]);
    expect(templatePieces("{{ciudad}}", [])).toEqual([{ text: "ciudad", tag: true }]);
  });
});
