import { describe, expect, it } from "vitest";
import { editableTextRanges, styleEditableText } from "./htmlText";
import { cleanTextStyle, textFontsLink, textToolsScript } from "./htmlTextTools";
import { htmlBlockEditDocument } from "./htmlBlock";

const RED = "color:#ff0000";
const paint = (html: string, index: number, from: number, to: number, style = RED, text: string | null = null) => styleEditableText(html, index, { text, from, to, style });

describe("the look of a text of the owner's HTML", () => {
  it("wraps the whole text, changes it and takes it off, leaving the code as it was", () => {
    const html = "<h1>\n  Hola mundo\n</h1><p>Otro</p>";
    const one = paint(html, 0, 0, 14)!;
    expect(one).toBe('<h1>\n  <fl-x style="color:#ff0000">Hola mundo</fl-x>\n</h1><p>Otro</p>');
    expect(editableTextRanges(one)).toHaveLength(2);
    expect(paint(one, 0, 0, 10, "font-weight:700")).toBe('<h1>\n  <fl-x style="font-weight:700">Hola mundo</fl-x>\n</h1><p>Otro</p>');
    expect(paint(one, 0, 0, 10, "")).toBe(html);
    expect(paint(html, 1, 0, 4, "")).toBe(html);
  });

  it("only some words, also inside a text that already has a look", () => {
    expect(paint("<p>Uno dos tres</p>", 0, 4, 7)).toBe('<p>Uno <fl-x style="color:#ff0000">dos</fl-x> tres</p>');
    expect(paint("<p>Uno dos tres</p>", 0, 3, 8)).toBe('<p>Uno <fl-x style="color:#ff0000">dos</fl-x> tres</p>');
    const all = paint("<p>Uno dos</p>", 0, 0, 7)!;
    expect(paint(all, 0, 4, 7, "font-weight:700")).toBe('<p><fl-x style="color:#ff0000">Uno <fl-x style="font-weight:700">dos</fl-x></fl-x></p>');
  });

  it("counts characters as they are seen, not as they are written", () => {
    expect(paint("<p>Pan &amp; café&nbsp;ya</p>", 0, 4, 5)).toBe('<p>Pan <fl-x style="color:#ff0000">&amp;</fl-x> café&nbsp;ya</p>');
    expect(paint("<p>&#128512; hola</p>", 0, 3, 7)).toBe('<p>&#128512; <fl-x style="color:#ff0000">hola</fl-x></p>');
  });

  it("saves what was being written at the same time", () => {
    expect(paint("<p>  Viejo</p>", 0, 0, 5, RED, "Nuevo <b>")).toBe('<p>  <fl-x style="color:#ff0000">Nuevo</fl-x> &lt;b&gt;</p>');
    expect(paint("<p>Viejo</p>", 0, 0, 5, RED, "   ")).toBeNull();
  });

  it("takes only our own properties", () => {
    expect(cleanTextStyle("color:#aabbcc;font-family:'Playfair Display',sans-serif;font-size:1.2em")).toBe("color:#aabbcc;font-family:'Playfair Display',sans-serif;font-size:1.2em");
    for (const bad of ['color:red"><script>', "background:url(x)", "color:#fff", "position:fixed", "font-family:'a';x", "font-size:99em", "color"]) expect(cleanTextStyle(bad)).toBeNull();
    expect(paint("<p>Hola</p>", 0, 0, 4, 'color:#ff0000" onclick="x')).toBeNull();
    expect(paint("<p>Hola</p>", 7, 0, 4)).toBeNull();
    expect(paint("<p>Hola</p>", 0, 9, 9)).toBeNull();
  });

  it("loads the fonts chosen, once each, and only ours", () => {
    const link = textFontsLink(`<fl-x style="font-family:'Playfair Display',sans-serif">a</fl-x><fl-x style="color:#000000;font-family:'Playfair Display',sans-serif">b</fl-x><fl-x style="font-family:'Rara',sans-serif">c</fl-x>`);
    expect(link.match(/family=/g)).toHaveLength(1);
    expect(link).toContain("Playfair+Display:wght@400;700");
    expect(textFontsLink("<p>Hola</p>")).toBe("");
  });

  it("the bar goes only in the editor and is valid code", () => {
    const code = /<script>([\s\S]*)<\/script>/.exec(textToolsScript(1))![1];
    expect(() => new Function(code)).not.toThrow();
    expect(htmlBlockEditDocument("<p>Hola</p>", 1)).toContain("__flText=");
  });
});
