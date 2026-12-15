import { describe, expect, it } from "vitest";
import { parseCsv, rowsFromCsv, rowsFromPicker, rowsFromVcf } from "./contactImport";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes and newlines inside quotes", () => {
    expect(parseCsv('a,b\n"x, y","say ""hi""\nthere"\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nthere'],
    ]);
  });

  it("detects the semicolon separator from Spanish-locale Excel", () => {
    expect(parseCsv("telefono;nombre\r\n3001234567;Ana\r\n")).toEqual([
      ["telefono", "nombre"],
      ["3001234567", "Ana"],
    ]);
  });
});

describe("rowsFromCsv", () => {
  it("maps columns by header in any order, with accents and a BOM", () => {
    const { rows, error } = rowsFromCsv("﻿Nombre;Teléfono;Correo\nAna;+57 300 123 4567;ana@x.co\n");
    expect(error).toBeNull();
    expect(rows).toEqual([{ phone: "+57 300 123 4567", name: "Ana", email: "ana@x.co", tags: undefined, notes: undefined }]);
  });

  it("explains a missing phone column", () => {
    expect(rowsFromCsv("nombre,correo\nAna,a@x.co").error).toMatch(/teléfono/);
  });

  it("skips blank lines", () => {
    expect(rowsFromCsv("telefono\n\n3001234567\n\n").rows).toHaveLength(1);
  });
});

describe("rowsFromVcf", () => {
  it("reads iPhone and Android cards: name, several phones, email, folded lines", () => {
    const vcf = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:López;María;;;",
      "FN:María López",
      "item1.TEL;type=CELL;type=VOICE;type=pref:+57 300 123 4567",
      "TEL;TYPE=HOME:(601) 555 0100",
      "EMAIL;type=INTERNET:maria@correo.com",
      "NOTE:linea larga que se",
      "  dobla",
      "END:VCARD",
      "BEGIN:VCARD",
      "VERSION:2.1",
      "N:Pérez;Juan",
      "TEL;CELL:3005550199",
      "END:VCARD",
    ].join("\r\n");
    const { rows, error } = rowsFromVcf(vcf);
    expect(error).toBeNull();
    expect(rows.map((r) => [r.name, r.phone, r.email])).toEqual([
      ["María López", "+57 300 123 4567", "maria@correo.com"],
      ["María López", "(601) 555 0100", "maria@correo.com"],
      ["Juan Pérez", "3005550199", undefined],
    ]);
    expect(rows.every((r) => r.tags === "Importado del celular")).toBe(true);
  });

  it("decodes quoted-printable names of old Android exports", () => {
    const vcf = "BEGIN:VCARD\nVERSION:2.1\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Mar=C3=ADa\nTEL:3001112233\nEND:VCARD\n";
    expect(rowsFromVcf(vcf).rows[0].name).toBe("María");
  });

  it("skips contacts without a real phone and the same number twice", () => {
    const vcf = "BEGIN:VCARD\nFN:Sin tel\nEND:VCARD\nBEGIN:VCARD\nFN:Ana\nTEL:+57 300 111 2233\nTEL:573001112233\nTEL:123\nEND:VCARD\n";
    const { rows } = rowsFromVcf(vcf);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("Ana");
  });

  it("explains when the file has no contacts", () => {
    expect(rowsFromVcf("hola").error).toMatch(/No encontramos contactos/);
  });
});

describe("rowsFromPicker", () => {
  it("turns the browser contact picker result into rows", () => {
    const { rows } = rowsFromPicker([{ name: ["Ana"], tel: ["300 111 2233", "300 111 2233"], email: ["a@x.co"] }, { name: ["Sin"], tel: [] }]);
    expect(rows).toEqual([{ phone: "300 111 2233", name: "Ana", email: "a@x.co", tags: "Importado del celular", notes: undefined }]);
  });
});
