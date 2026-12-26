import { describe, expect, it } from "vitest";
import { guessNiche, withOwnContact } from "./pageNiche";
import { SAMPLE_HTML } from "./htmlSample";

describe("filing a page in its niche", () => {
  it("reads the kind of business from the page's words", () => {
    expect(guessNiche("Health", "<h1>Odontología estética con rigor médico</h1><p>Ortodoncia, implantes dentales y blanqueamiento para tu sonrisa.</p>")).toBe("odontologos");
    expect(guessNiche("Bufete Ríos", "<h1>Abogados de familia</h1><p>Divorcios y demandas.</p>")).toBe("abogados");
    expect(guessNiche("PowerGym", "<p>Entrenamientos y rutinas en un gimnasio cerca de ti</p>")).toBe("gimnasios");
  });

  it("does not guess when the page does not say it, nor from its code", () => {
    expect(guessNiche("Mi página", "<p>Hola mundo</p>")).toBeNull();
    expect(guessNiche("Mi página", "<style>.dental{}</style><script>var dental='dental dental dental dental'</script><p>Hola</p>")).toBeNull();
    expect(guessNiche("Página de prueba", SAMPLE_HTML)).toBeNull();
  });
});

describe("a template used by another account", () => {
  const to = { whatsapp: "+57 310 222 3344", agendaUrl: "https://agente.funnelslabs.app/sitio/mi-agenda", slugs: ["agencia-citas"] };
  it("leads to the new owner's WhatsApp and booking page", () => {
    const code = `window.WHATSAPP="573000000000"; a='https://wa.me/573001112233?text=Hola'; b="https://api.whatsapp.com/send?phone=573001112233&text=x"; window.AGENDA="https://agente.funnelslabs.app/sitio/agencia-citas"; <a href="tel:+57 300 111 2233">`;
    expect(withOwnContact(code, to)).toBe(`window.WHATSAPP="573102223344"; a='https://wa.me/573102223344?text=Hola'; b="https://api.whatsapp.com/send?phone=573102223344&text=x"; window.AGENDA="https://agente.funnelslabs.app/sitio/mi-agenda"; <a href="tel:+573102223344">`);
  });
  it("without a booking page of its own, the button opens its WhatsApp; other links stay", () => {
    const code = `<a href="https://agente.funnelslabs.app/sitio/agencia-citas?x=1">a</a><a href="https://agente.funnelslabs.app/sitio/agencia-citas-2">b</a><b>2.000.000 de pesos</b>`;
    expect(withOwnContact(code, { ...to, agendaUrl: null })).toBe(`<a href="https://wa.me/573102223344">a</a><a href="https://agente.funnelslabs.app/sitio/agencia-citas-2">b</a><b>2.000.000 de pesos</b>`);
  });
});
