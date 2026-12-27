import { describe, expect, it } from "vitest";
import { pageThumb } from "./pageThumb";

const html = (code: string, swaps?: object[]) => ({ content: { fullHtml: true, sections: [{ type: "hero" }, { type: "html", code, swaps }] } });

describe("the picture of a page in the list of a phone", () => {
  it("is the first photo of the owner's HTML, not its logo", () => {
    expect(pageThumb(html('<img src="https://x.co/logo.png"><img src="https://x.co/hero.jpg?w=2">'))).toBe("https://x.co/hero.jpg?w=2");
    expect(pageThumb(html('var B="https://x.co/img/";window.IMG={hero:B+"hero.jpg",a:B+"a.webp"}'))).toBe("https://x.co/img/hero.jpg");
    expect(pageThumb(html("<style>.h{background:url(https://x.co/f.webp)}</style>"))).toBe("https://x.co/f.webp");
  });

  it("is the one the owner changed it for, unless it is a clip", () => {
    const code = '<img src="https://x.co/hero.jpg">';
    expect(pageThumb(html(code, [{ k: "img", u: "https://x.co/hero.jpg", p: "", t: "https://y.co/mia.webp" }]))).toBe("https://y.co/mia.webp");
    expect(pageThumb(html(code, [{ k: "img", u: "https://x.co/hero.jpg", p: "", t: "https://y.co/mia.mp4" }]))).toBe("https://x.co/hero.jpg");
  });

  it("of the other pages: their own photo, or their template's", () => {
    expect(pageThumb({ content: { sections: [] }, aiImageUrl: "https://x.co/ia.png" }, "/plantillas/a.webp")).toBe("https://x.co/ia.png");
    expect(pageThumb({ content: { sections: [{ type: "gallery", photos: ["https://x.co/g.jpg"] }] } })).toBe("https://x.co/g.jpg");
    expect(pageThumb({ content: {} }, "/plantillas/a.webp")).toBe("/plantillas/a.webp");
    expect(pageThumb({ content: null })).toBeNull();
    expect(pageThumb(html("<p>Hola</p>"))).toBeNull();
  });
});
