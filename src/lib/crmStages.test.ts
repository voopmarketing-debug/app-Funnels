import { describe, expect, it } from "vitest";
import { stageTones } from "./crmStages";

describe("stageTones", () => {
  it("paints the sale lime, the lost one coral and gives the rest different colours", () => {
    const tones = stageTones(["En conversación", "Nuevo", "Interesado", "Ganado", "Perdido", "sin contestar"]);
    expect(tones.map((t) => t.tone)).toEqual(["a", "b", "c", "ganada", "perdida", "a"]);
    expect(tones.map((t) => t.icon)).toEqual(["chat", "star", "heart", "check", "eyeOff", "clock"]);
  });

  it("reads the names a business gives its own stages", () => {
    const tones = stageTones(["Cita agendada", "No interesado", "Vendido", "Etapa 4"]);
    expect(tones.map((t) => t.tone)).toEqual(["a", "perdida", "ganada", "b"]);
    expect(tones.map((t) => t.icon)).toEqual(["calendar", "eyeOff", "check", "person"]);
  });
});
