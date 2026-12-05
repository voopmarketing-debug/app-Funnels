import { describe, expect, it } from "vitest";
import type { Flow } from "./flow";
import { fillFlowHoles, hasHoles, holeKind } from "./businessFacts";

const flow = (text: string): Flow => ({ start: "a", steps: { a: { id: "a", type: "message", text } } });
const text = (f: Flow) => (f.steps.a as { text: string }).text;

describe("businessFacts", () => {
  it("knows what each hole asks for", () => {
    expect(holeKind("(escribe aquí tus precios o servicios principales)")).toBe("precios");
    expect(holeKind("(escribe aquí tu dirección)")).toBe("direccion");
    expect(holeKind("(escribe aquí tu horario)")).toBe("horario");
    expect(holeKind("(escribe aquí el enlace de tu reseña)")).toBe("resena");
    expect(holeKind("(escribe aquí en 2 frases qué haces y para quién es)")).toBe("descripcion");
    expect(holeKind("(escribe aquí otra cosa)")).toBeNull();
  });

  it("puts a price list on its own lines, away from the sentence", () => {
    const r = fillFlowHoles(flow("Con gusto. (escribe aquí tus precios o servicios principales) ¿Qué prefieres?"), { precios: "• Corte — $30.000\n• Barba — $20.000" });
    expect(text(r.flow)).toBe("Con gusto.\n\n• Corte — $30.000\n• Barba — $20.000\n\n¿Qué prefieres?");
    expect(r.filled).toBe(1);
    expect(r.left).toBe(0);
  });

  it("fills a one-line fact inline and leaves what it has no data for", () => {
    const r = fillFlowHoles(flow("Estamos en (escribe aquí tu dirección). Atendemos (escribe aquí tu horario)."), { direccion: "Calle 10 #5-20", horario: null });
    expect(text(r.flow)).toBe("Estamos en Calle 10 #5-20. Atendemos (escribe aquí tu horario).");
    expect(r.filled).toBe(1);
    expect(r.left).toBe(1);
    expect(hasHoles(r.flow)).toBe(true);
    expect(hasHoles(fillFlowHoles(flow("(escribe aquí tu horario)"), { horario: "L-V 9 a 5" }).flow)).toBe(false);
  });

  it("never cuts a list in the middle of an item", () => {
    const long = Array.from({ length: 40 }, (_, i) => `• Servicio número ${i + 1} — $${(i + 1) * 1000}`).join("\n");
    const r = fillFlowHoles(flow("(escribe aquí tus precios)"), { precios: long });
    expect(text(r.flow).length).toBeLessThanOrEqual(600);
    expect(text(r.flow).split("\n").every((l) => /^• Servicio número \d+ — \$\d+$/.test(l))).toBe(true);
  });
});
