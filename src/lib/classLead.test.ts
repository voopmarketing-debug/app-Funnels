import { describe, expect, it } from "vitest";
import { CLASS_REQUEST_TEXT, buildClassWhatsAppLink, classGreeting, classWelcomeEmail, classWhatsAppLink, codeInMessage, decodeInvisibleCode, encodeInvisibleCode, isClassCode, isClassRequest, newClassCode } from "./classLead";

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

describe("hidden code", () => {
  it("is invisible and comes back out of the message", () => {
    const hidden = encodeInvisibleCode("K7M2QX");
    expect(hidden.replace(/[\u200b\u200c\u200d]/g, "")).toBe("");
    expect(decodeInvisibleCode(CLASS_REQUEST_TEXT + hidden)).toBe("K7M2QX");
    expect(codeInMessage(CLASS_REQUEST_TEXT + hidden)).toBe("K7M2QX");
  });
  it("works for every code", () => {
    for (let i = 0; i < 100; i++) {
      const code = newClassCode();
      expect(codeInMessage("x" + encodeInvisibleCode(code))).toBe(code);
    }
  });
  it("a message without it is still recognised as asking for the class", () => {
    expect(codeInMessage(CLASS_REQUEST_TEXT)).toBeNull();
    expect(isClassRequest(CLASS_REQUEST_TEXT)).toBe(true);
    expect(isClassRequest("Hola, ¿cuánto cuesta?")).toBe(false);
  });
});

describe("link and greeting", () => {
  it("builds a wa.me link that shows only the request, with the code hidden in it", () => {
    const link = classWhatsAppLink("K7M2QX");
    expect(link.startsWith("https://wa.me/")).toBe(true);
    const text = decodeURIComponent(link.split("?text=")[1]);
    expect(text.replace(/[\u200b\u200c\u200d]/g, "")).toBe(CLASS_REQUEST_TEXT);
    expect(codeInMessage(text)).toBe("K7M2QX");
  });
  it("the wa.me link goes to the number it is given, with the request and the hidden code", () => {
    const link = buildClassWhatsAppLink("573001112233", "K7M2QX");
    expect(link.startsWith("https://wa.me/573001112233?text=")).toBe(true);
    expect(codeInMessage(decodeURIComponent(link.split("?text=")[1]))).toBe("K7M2QX");
  });
  it("the welcome email names what is learned, links the class and escapes the name", () => {
    const mail = classWelcomeEmail("María <b>", "K7M2QX");
    expect(mail.subject).toBe("María, quiero enseñarte a vender sin estar pegado al celular");
    expect(classWelcomeEmail("", "K7M2QX").subject).toBe("Quiero enseñarte a vender sin estar pegado al celular");
    expect(mail.html).toContain("https://funnelslabs.app/clase/ver?c=K7M2QX");
    expect(mail.html).toContain("Cómo medir tus campañas y saber qué mejorar");
    expect(mail.html).toContain("Ver mi clase ahora");
    expect(mail.html).toContain("/bonos/guia-skills-funnels-labs.pdf");
    expect(mail.html).toContain("/bonos/prompt-maestro-web.txt");
    expect(mail.html).not.toContain("<b>");
  });
  it("greets by first name and shares the class link", () => {
    const text = classGreeting("María Pérez", "K7M2QX");
    expect(text).toContain("María");
    expect(text).not.toContain("Pérez");
    expect(text).toContain("https://funnelslabs.app/clase/ver?c=K7M2QX");
    expect(text).toContain("/bonos/guia-skills-funnels-labs.pdf");
    expect(text).toContain("/bonos/prompt-maestro-web.txt");
  });
  it("without a code it shares the plain class link", () => {
    const text = classGreeting("", null);
    expect(text).toContain("https://funnelslabs.app/clase/ver");
    expect(text).not.toContain("?c=");
  });
});
