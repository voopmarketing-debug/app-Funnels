import { describe, expect, it } from "vitest";
import { lintTemplate } from "./templateLint";

const lint = (bodyText: string, category: "MARKETING" | "UTILITY" = "UTILITY", buttons?: { text: string; url: string }[]) => lintTemplate({ bodyText, category, buttons });

describe("lintTemplate", () => {
  it("accepts a clear reminder", () => {
    const r = lint("Hola [nombre del lead], te recordamos tu cita de mañana a las [hora de la cita]. Si no puedes asistir, avísanos por aquí.");
    expect(r.errors).toEqual([]);
    expect(r.promo).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it("refuses a variable at the start or end and two variables together", () => {
    expect(lint("[nombre del lead] tu cita está confirmada para mañana").errors.length).toBeGreaterThan(0);
    expect(lint("Tu cita está confirmada para mañana, [nombre del lead]").errors.length).toBeGreaterThan(0);
    expect(lint("Hola, la cita de [nombre del lead] [apellido] está lista y confirmada hoy mismo.").errors.join(" ")).toMatch(/pegadas/);
  });

  it("refuses too many variables for the text", () => {
    expect(lint("Hola [nombre del lead] [fecha de la cita] [hora de la cita] ya.").errors.join(" ")).toMatch(/muchas variables/);
  });

  it("refuses shortened links and secret requests", () => {
    expect(lint("Mira todo aquí: https://bit.ly/abc123 y escríbenos cuando quieras.", "MARKETING").errors.join(" ")).toMatch(/acortados/);
    expect(lint("Para confirmar tu pedido envíanos el número de tarjeta por este chat por favor.", "MARKETING").errors.join(" ")).toMatch(/tarjeta/);
    expect(lint("Mira el catálogo completo aquí cuando quieras verlo.", "MARKETING", [{ text: "Ver", url: "http://ejemplo.com" }]).errors.join(" ")).toMatch(/https/);
  });

  it("flags promotion inside a Utility template, but not in Marketing", () => {
    expect(lint("Hola [nombre del lead], aprovecha el descuento del 20% en tu próxima cita con nosotros.").promo.length).toBe(1);
    expect(lint("Hola [nombre del lead], aprovecha el descuento del 20% en tu próxima cita con nosotros.", "MARKETING").promo).toEqual([]);
  });

  it("warns about shouting and a Utility message with nothing to confirm", () => {
    expect(lint("ÚLTIMA OPORTUNIDAD PARA APROVECHAR ESTA GRAN OFERTA HOY MISMO", "MARKETING").warnings.join(" ")).toMatch(/MAYÚSCULAS/);
    expect(lint("Hola, queremos contarte las novedades de nuestro negocio este mes.").warnings.join(" ")).toMatch(/Utilidad/);
  });
});
