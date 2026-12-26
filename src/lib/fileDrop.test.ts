import { describe, expect, it } from "vitest";
import { dropText, fileMatches, mayMatch, wrongFileText } from "./fileDrop";

const HTML = ".html,.htm,text/html";
const PHOTO = "image/jpeg,image/png,image/webp";

describe("files dragged onto a box", () => {
  it("accepts by extension, type and family", () => {
    expect(fileMatches({ name: "clinica-dental.HTML", type: "" }, HTML)).toBe(true);
    expect(fileMatches({ name: "foto.png", type: "image/png" }, HTML)).toBe(false);
    expect(fileMatches({ name: "foto.heic", type: "image/heic" }, "image/*")).toBe(true);
    expect(fileMatches({ name: "foto.gif", type: "image/gif" }, PHOTO)).toBe(false);
    expect(fileMatches({ name: "lo-que-sea.zip", type: "application/zip" }, "")).toBe(true);
  });

  it("does not say no while the kind of file is unknown", () => {
    expect(mayMatch("", HTML)).toBe(true);
    expect(mayMatch("text/html", PHOTO)).toBe(false);
    expect(mayMatch("image/png", HTML)).toBe(false);
    expect(mayMatch("application/vnd.ms-excel", ".csv")).toBe(true);
    expect(mayMatch("image/png", ".csv")).toBe(false);
  });

  it("asks for what goes in each box", () => {
    expect(dropText(HTML)).toBe("Suelta aquí tu archivo .html");
    expect(dropText(PHOTO)).toBe("Suelta aquí tu foto");
    expect(dropText(".vcf,.csv,.txt")).toBe("Suelta aquí tu lista de contactos");
    expect(dropText("")).toBe("Suelta aquí tu archivo");
    expect(wrongFileText(PHOTO)).toBe("Aquí va una imagen JPG, PNG, WEBP");
    expect(wrongFileText(HTML)).toBe("Aquí va un archivo .html");
  });
});
