import { describe, expect, it } from "vitest";
import { htmlBlockEditDocument, htmlBlockFromContent } from "./htmlBlock";
import { FRAME_RUNTIME, MOTION_SCRIPT, alwaysMoving, screenUnits, swapsScript } from "./htmlFrameRuntime";
import { buildHtmlPageContent } from "./websiteNicheTemplates";
import { applyBlockOp } from "./websiteBlocks";
import { renderWebsiteHtmlV2 } from "./websiteTemplateV2";
import { videoFileUrl } from "./videoEmbed";
import { siteFileProblem } from "./siteMedia";
import { SITE_SCRIPT } from "./siteScript";

const page = () => buildHtmlPageContent({ businessName: "Áurea", html: "<html><head></head><body><p>Hola</p></body></html>" });
const NEW = "https://x.public.blob.vercel-storage.com/sites/b/foto.webp";
const OLD = { k: "img" as const, u: "https://x.co/hero.jpg", p: "#inicio>div:0>img:0" };
const scripts = (html: string) => [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

describe("the owner's HTML in its frame", () => {
  it("every script we add is valid code", () => {
    for (const code of [...scripts(FRAME_RUNTIME), ...scripts(MOTION_SCRIPT), ...scripts(htmlBlockEditDocument("<p>Hola</p>", 1)), SITE_SCRIPT]) expect(() => new Function(code)).not.toThrow();
  });

  it("the runtime goes before the owner's scripts", () => {
    const content = buildHtmlPageContent({ businessName: "X", html: "<html><head><script>mio()</script></head><body></body></html>" });
    const doc = htmlBlockFromContent(content, 1)!;
    expect(doc.indexOf("data-fl-runtime")).toBeGreaterThan(0);
    expect(doc.indexOf("data-fl-runtime")).toBeLessThan(doc.indexOf("mio()"));
  });

  it("a full screen section uses the visitor's screen when the frame grows with its content", () => {
    const code = '<style>.a{height:100vh;min-height:calc(50.5svh - 10px)}</style><p style="height:80vh">100vh</p>';
    expect(screenUnits(code)).toBe('<style>.a{height:calc(var(--fl-vh,8px)*100);min-height:calc(calc(var(--fl-vh,8px)*50.5) - 10px)}</style><p style="height:calc(var(--fl-vh,8px)*80)">100vh</p>');
    const full = buildHtmlPageContent({ businessName: "X", html: code });
    expect(htmlBlockFromContent(full, 1)).toContain(".a{height:100vh");
    expect(htmlBlockFromContent({ ...full, fullHtml: undefined }, 1)).toContain("--fl-vh,8px)*100");
  });

  it("moves for everybody only when its owner chose it", () => {
    const code = "<style>@media(prefers-reduced-motion:reduce){*{animation:none}}@media (prefers-reduced-motion: no-preference){.a{animation:x}}</style><p>(prefers-reduced-motion:reduce)</p>";
    expect(alwaysMoving(code)).toBe("<style>@media(max-width:0px){*{animation:none}}@media (min-width:0px){.a{animation:x}}</style><p>(prefers-reduced-motion:reduce)</p>");
    const content = buildHtmlPageContent({ businessName: "X", html: code });
    expect(htmlBlockFromContent(content, 1)).toContain("@media(prefers-reduced-motion:reduce)");
    for (const doc of [htmlBlockFromContent({ ...content, motion: true }, 1), htmlBlockFromContent(content, 1, true), htmlBlockFromContent(content, 1, false, true)]) {
      expect(doc).toContain("@media(max-width:0px)");
      expect(doc).toContain("window.matchMedia=function");
    }
  });

  it("a whole page does not slide sideways on a phone; a block of ours is left as it is", () => {
    for (const edit of [false, true]) {
      expect(htmlBlockFromContent(page(), 1, edit)).toContain("overflow-x:clip!important");
      expect(htmlBlockFromContent({ ...page(), fullHtml: undefined }, 1, edit)).not.toContain("overflow-x:clip");
    }
  });

  it("the editor can show the page as a visitor sees it", () => {
    const ctx = { businessName: "X", trackingBasePath: "/sitio/x", preview: true, edit: true };
    expect(renderWebsiteHtmlV2(page(), ctx)).toContain("/bloque/1?preview=1&amp;edit=1");
    expect(renderWebsiteHtmlV2(page(), { ...ctx, live: true })).not.toContain("edit=1");
  });
});

describe("changing the pictures of the owner's HTML", () => {
  const change = (content: ReturnType<typeof page>, op: object) => applyBlockOp(content, { kind: "htmlMedia", index: 1, ...OLD, t: NEW, ...op } as never, {});
  const swaps = (r: ReturnType<typeof change>) => (r.ok && r.content.sections[1].type === "html" ? r.content.sections[1].swaps : "error");

  it("keeps the code and remembers the new one, place by place", () => {
    const one = change(page(), {});
    expect(swaps(one)).toEqual([{ ...OLD, t: NEW }]);
    if (!one.ok) return;
    const again = change(one.content, { t: `${NEW}?2` });
    expect(swaps(again)).toEqual([{ ...OLD, t: `${NEW}?2` }]);
    const other = change(one.content, { p: "#tono>img:0" });
    expect(swaps(other)).toHaveLength(2);
    if (!other.ok) return;
    expect(swaps(change(other.content, { p: "" }))).toEqual([{ ...OLD, p: "", t: NEW }]);
    expect(swaps(change(one.content, { t: null }))).toBeUndefined();
    expect(one.content.sections[1]).toMatchObject({ code: expect.stringContaining("<p>Hola</p>") });
    expect(htmlBlockFromContent(one.content, 1)).toContain(NEW);
  });

  it("only takes clean https addresses, on an HTML block", () => {
    for (const t of ["http://x.co/a.jpg", "javascript:alert(1)", 'https://x.co/a.jpg"){}', "https://x.co/</script>"]) expect(change(page(), { t }).ok).toBe(false);
    expect(change(page(), { index: 0 }).ok).toBe(false);
  });

  it("nothing in the list can close the script it travels in", () => {
    const out = swapsScript([{ k: "img", u: "</script><script>alert(1)", p: "", t: NEW }]);
    expect(out.match(/<\/script>/g)).toHaveLength(1);
    expect(swapsScript([])).toBe("");
  });
});

describe("short videos", () => {
  it("tells a video file from a platform's link", () => {
    expect(videoFileUrl("https://x.co/a/clip.MP4?v=2")).toBe("https://x.co/a/clip.MP4?v=2");
    expect(videoFileUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoFileUrl("http://x.co/clip.mp4")).toBeNull();
    expect(videoFileUrl("https://x.co/pagina?f=clip.mp4")).toBeNull();
  });

  it("refuses what a page cannot show, and what weighs too much", () => {
    expect(siteFileProblem({ type: "image/png", size: 9e6 })).toBeNull();
    expect(siteFileProblem({ type: "video/mp4", size: 5e6 })).toBeNull();
    expect(siteFileProblem({ type: "video/mp4", size: 60 * 1048576 })).toContain("60 MB");
    expect(siteFileProblem({ type: "video/mp4", size: 5e6 }, false)).toContain("foto");
    expect(siteFileProblem({ type: "image/svg+xml", size: 100 })).toContain("foto");
  });
});
