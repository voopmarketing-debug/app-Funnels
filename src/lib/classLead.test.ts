import { describe, expect, it } from "vitest";
import { classGreeting, classWelcomeEmail, classWhatsAppLink, codeInMessage, isClassCode, newClassCode } from "./classLead";

describe("class lead code", () => {
  it("makes six characters without confusing ones", () => {
    for (let i = 0; i < 200; i++) expect(isClassCode(newClassCode())).toBe(true);
  });
  it("rejects anything else", () => {
    expect(isClassCode("abc")).toBe(false);
    expect(isClassCode("ABCDE0")).toBe(false);
    expect(isClassCode(null)).toBe(false);
  });
});

describe("codeInMessage", () => {
  it("finds the code in the prefilled WhatsApp message", () => {
    expect(codeInMessage("Hola, soy María. Quiero ver la clase gratuita. Mi código: K7M2QX")).toBe("K7M2QX");
  });
  it("accepts lowercase and no accent", () => {
    expect(codeInMessage("mi codigo k7m2qx")).toBe("K7M2QX");
  });
  it("ignores messages without a valid code", () => {
    expect(codeInMessage("Hola, ¿cuánto cuesta?")).toBeNull();
    expect(codeInMessage("Mi código: 0O1I1L")).toBeNull();
  });
});

describe("link and greeting", () => {
  it("builds a wa.me link that asks for access and carries the code", () => {
    const link = classWhatsAppLink("María Pérez", "K7M2QX");
    expect(link.startsWith("https://wa.me/")).toBe(true);
    expect(decodeURIComponent(link)).toContain("quiero mi acceso a la clase gratuita");
    expect(decodeURIComponent(link)).toContain("K7M2QX");
  });
  it("the welcome email names what is learned, links the class and escapes the name", () => {
    const mail = classWelcomeEmail("María <b>", "K7M2QX");
    expect(mail.subject).toBe("María, quiero enseñarte a vender sin estar pegado al celular");
    expect(classWelcomeEmail("", "K7M2QX").subject).toBe("Quiero enseñarte a vender sin estar pegado al celular");
    expect(mail.html).toContain("https://funnelslabs.app/clase/ver?c=K7M2QX");
    expect(mail.html).toContain("Cómo medir tus campañas y saber qué mejorar");
    expect(mail.html).toContain("Ver mi clase ahora");
    expect(mail.html).not.toContain("<b>");
  });
  it("greets by first name and shares the class link", () => {
    const text = classGreeting("María Pérez", "K7M2QX");
    expect(text).toContain("María");
    expect(text).not.toContain("Pérez");
    expect(text).toContain("https://funnelslabs.app/clase/ver?c=K7M2QX");
  });
});
