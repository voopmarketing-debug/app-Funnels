import { describe, expect, it } from "vitest";
import { broadcastSummary, broadcastTitle, type BroadcastNumbers } from "./broadcastSummary";

const say = (b: Partial<BroadcastNumbers>) => {
  const s = broadcastSummary({ status: "SENT", total: 42, sent: 41, delivered: 40, replied: 12, failReason: null, ...b });
  return [s.state, s.parts.map((p) => p.text).join("")];
};

describe("broadcastSummary", () => {
  it("tells who got it and who answered", () => {
    expect(say({})).toEqual(["bien", "Le llegó a 40 personas y 12 te respondieron"]);
    expect(say({ delivered: 1, replied: 1 })).toEqual(["bien", "Le llegó a 1 persona y 1 te respondió"]);
    expect(say({ replied: 0 })).toEqual(["bien", "Le llegó a 40 personas y nadie ha respondido todavía"]);
  });
  it("does not say it arrived before WhatsApp confirms it", () => {
    expect(say({ delivered: 0, replied: 0 })[1]).toBe("Se envió a 41 personas y nadie ha respondido todavía");
  });
  it("counts as arrived whoever answered", () => {
    expect(say({ delivered: 2, replied: 5 })[1]).toBe("Le llegó a 5 personas y 5 te respondieron");
  });
  it("tells the ones that are waiting and the ones that failed", () => {
    expect(say({ status: "SCHEDULED" })).toEqual(["espera", "Le llegará a 42 personas"]);
    expect(say({ status: "SENDING" })).toEqual(["espera", "Se está enviando a 42 personas"]);
    expect(say({ status: "FAILED", failReason: "No había contactos a quienes enviar." })).toEqual(["mal", "No se envió. No había contactos a quienes enviar."]);
    expect(say({ status: "FAILED" })).toEqual(["mal", "No se envió."]);
    expect(say({ sent: 0, delivered: 0, replied: 0 })).toEqual(["mal", "No le llegó a nadie"]);
  });
});

describe("broadcastTitle", () => {
  it("reads like a name", () => {
    expect(broadcastTitle("recordatorio_cita", "x")).toBe("Recordatorio cita");
    expect(broadcastTitle(null, "")).toBe("Difusión");
    expect(broadcastTitle(null, "Esta semana la limpieza tiene 20% de descuento. ¿Te guardo un espacio?").length).toBeLessThanOrEqual(48);
  });
});
