import { describe, expect, it } from "vitest";
import { isSampleNumber, phoneDigits, readWhatsapp, typedLink, whatsappUrl } from "./buttonTargets";
import { htmlBlockFromContent } from "./htmlBlock";
import { applyBlockOp } from "./websiteBlocks";
import { buildHtmlPageContent } from "./websiteNicheTemplates";

const page = () => buildHtmlPageContent({ businessName: "Áurea", html: '<html><body><section id="a"><a href="https://x.co/a">Agenda</a><button>Ver</button></section></body></html>' });
const OLD = { u: "https://x.co/a", p: "#a>a:0" };
const change = (content: ReturnType<typeof page>, op: object) => applyBlockOp(content, { kind: "htmlLink", index: 1, ...OLD, t: "https://wa.me/573001112233", ...op } as never, {});
const hrefs = (r: ReturnType<typeof change>) => (r.ok ? (r.content.sections[1] as { hrefs?: unknown }).hrefs : r.error);

describe("where the buttons of the owner's HTML go", () => {
  it("is remembered place by place, or for all that go to the same address", () => {
    const one = change(page(), {});
    expect(hrefs(one)).toEqual([{ ...OLD, t: "https://wa.me/573001112233" }]);
    const all = change(one.ok ? one.content : page(), { p: "", t: "#a" });
    expect(hrefs(all)).toEqual([{ u: OLD.u, p: "", t: "#a" }]);
    expect(hrefs(change(all.ok ? all.content : page(), { p: "", t: null }))).toBeUndefined();
  });

  it("only takes addresses that can be opened", () => {
    for (const t of ["javascript:alert(1)", "hola", "data:text/html,x", ""]) expect(hrefs(change(page(), { t }))).toMatch(/Revisa el link/);
    expect(hrefs(change(page(), { u: "button", p: "" }))).toMatch(/uno por uno/);
  });

  it("goes before the page's scripts, without closing ours", () => {
    const r = change(page(), { t: "https://x.co/</script><b>" });
    const doc = htmlBlockFromContent(r.ok ? r.content : null, 1)!;
    expect(doc).toContain('window.__flLinks=[{"u":"https://x.co/a"');
    expect(doc).not.toContain("</script><b>");
    expect(htmlBlockFromContent(page(), 1)).not.toContain("window.__flLinks=[");
  });
});

describe("what the owner writes", () => {
  it("WhatsApp", () => {
    expect(whatsappUrl("300 123 4567", " Hola, ¿precio? ")).toBe("https://wa.me/573001234567?text=Hola%2C%20%C2%BFprecio%3F");
    expect(whatsappUrl("12", "")).toBeNull();
    expect(readWhatsapp("https://wa.me/573001234567?text=Hola%20t%C3%BA")).toEqual({ number: "573001234567", text: "Hola tú" });
    expect(readWhatsapp("https://api.whatsapp.com/send?phone=573001234567")?.number).toBe("573001234567");
    expect(readWhatsapp("https://x.co/wa.me/57")).toBeNull();
    expect(phoneDigits("+1 (305) 555-0100")).toBe("13055550100");
    expect(isSampleNumber("573000000000")).toBe(true);
    expect(isSampleNumber("573001234567")).toBe(false);
  });

  it("links", () => {
    expect(typedLink("instagram.com/aurea")).toBe("https://instagram.com/aurea");
    expect(typedLink("hola@aurea.co")).toBe("mailto:hola@aurea.co");
    expect(typedLink("#precios")).toBe("#precios");
    for (const bad of ["", "#", "hola", "javascript:alert(1)", "https://"]) expect(typedLink(bad)).toBeNull();
  });
});
