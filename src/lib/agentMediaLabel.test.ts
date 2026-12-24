import { describe, expect, it } from "vitest";
import { exampleChat, isEmptyLabel, labelFromFilename } from "./agentMediaLabel";

describe("labelFromFilename", () => {
  it("drops the extension and the separators", () => {
    expect(labelFromFilename("silla_azul-2.jpeg")).toBe("silla azul 2");
    expect(labelFromFilename(".png")).toBe("Archivo");
  });
});

describe("isEmptyLabel", () => {
  it.each([
    "IMG 4821",
    "DSC00231",
    "PXL 20260102 153012",
    "Gemini Generated Image ge28nge28nge28ng",
    "Gemini Generated Image sgzpiusgzpiusgzp",
    "WhatsApp Image 2026 01 02 at 3.04.05 PM",
    "Captura de pantalla 2026 12 24",
    "foto 1",
    "20260102",
    "a3f9c2d17b4e4c0f",
    "Archivo",
    "",
  ])("says nothing: %s", (label) => expect(isEmptyLabel(label)).toBe(true));

  it.each(["Silla azul, $180.000", "Catálogo completo 2027", "Foto silla azul", "Limpieza facial", "FONDO NEGRO VIDEO", "Cama", "Café", "Imagen corporativa", "Doctora Ana"])("says what it is: %s", (label) =>
    expect(isEmptyLabel(label)).toBe(false),
  );
});

describe("exampleChat", () => {
  it("asks for the thing without its price and answers with the full name", () => {
    const chat = exampleChat("Silla azul, $180.000", "image");
    expect(chat.ask).toBe("Silla azul, ¿me muestras una foto?");
    expect(chat.answer).toContain("$180.000");
  });
  it("does not quote a name that says nothing", () => {
    expect(exampleChat("IMG 4821", "image").answer).not.toContain("IMG");
  });
});
