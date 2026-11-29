import { describe, expect, it } from "vitest";
import { cleanPrivateButtons } from "./commentButtons";

describe("cleanPrivateButtons", () => {
  it("keeps complete buttons with a web link, adds https and cuts the title to 20 characters", () => {
    expect(cleanPrivateButtons([{ text: "  Ver catálogo completo de precios ", url: "ejemplo.com/catalogo" }])).toEqual([{ text: "Ver catálogo complet", url: "https://ejemplo.com/catalogo" }]);
  });
  it("drops incomplete or unsafe ones and keeps at most three", () => {
    const list = cleanPrivateButtons([
      { text: "", url: "https://a.com" },
      { text: "Sin enlace", url: "" },
      { text: "Raro", url: "javascript:alert(1)" },
      { text: "Uno", url: "https://1.com" },
      { text: "Dos", url: "https://2.com" },
      { text: "Tres", url: "https://3.com" },
      { text: "Cuatro", url: "https://4.com" },
    ]);
    expect(list.map((b) => b.text)).toEqual(["Uno", "Dos", "Tres"]);
    expect(cleanPrivateButtons("nope")).toEqual([]);
  });
});
