import { describe, expect, it } from "vitest";
import { ADDRESS_MAX, addressProblem, cleanAddress, typedAddress } from "./pageAddress";

describe("the address of a page", () => {
  it("turns what the owner writes into something that works in a link", () => {
    expect(cleanAddress("  Clínica Áurea · Citas! ")).toBe("clinica-aurea-citas");
    expect(cleanAddress("https://Mi Página/")).toBe("https-mi-pagina");
    expect(cleanAddress("ñandú_2026")).toBe("nandu-2026");
    expect(cleanAddress("¡¡!!")).toBe("");
    expect(cleanAddress("a".repeat(59) + " bc")).toBe("a".repeat(59));
    expect(cleanAddress("a".repeat(200))).toHaveLength(ADDRESS_MAX);
  });

  it("lets the next word be written", () => {
    expect(typedAddress("aurea ")).toBe("aurea-");
    expect(typedAddress("aurea-")).toBe("aurea-");
    expect(typedAddress("áureá")).toBe("aurea");
    expect(typedAddress(" ")).toBe("");
  });

  it("asks for a minimum", () => {
    expect(addressProblem("ab")).toContain("al menos 3");
    expect(addressProblem("abc")).toBeNull();
  });
});
