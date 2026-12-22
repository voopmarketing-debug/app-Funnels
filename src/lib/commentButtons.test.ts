import { describe, expect, it } from "vitest";
import { cleanPrivateButtons } from "./commentButtons";

describe("cleanPrivateButtons", () => {
  it("keeps complete buttons with a web link, adds https and cuts the title to 20 characters", () => {
    expect(cleanPrivateButtons([{ text: "  Ver catálogo completo de precios ", url: "ejemplo.com/catalogo" }])).toEqual([{ text: "Ver catálogo complet", url: "https://ejemplo.com/catalogo" }]);
  });
  it("drops incomplete or unsafe ones and keeps at most three", () => {
    const list = cleanPrivateButtons([
      { text: "", url: "https://a.com" },
      { text: "Sin enlace", url: "" },
      { text: "Raro", url: "javascript:alert(1)" },
      { text: "Uno", url: "https://1.com" },
      { text: "Dos", url: "https://2.com" },
      { text: "Tres", url: "https://3.com" },
      { text: "Cuatro", url: "https://4.com" },
    ]);
    expect(list.map((b) => b.text)).toEqual(["Uno", "Dos", "Tres"]);
    expect(cleanPrivateButtons("nope")).toEqual([]);
  });
});

import { cleanFirstButtons, cleanFlowSteps, flowPayload, MAX_FLOW_MESSAGES, parseFlowPayload } from "./commentButtons";

describe("comment flow", () => {
  it("keeps «next» buttons only where there is a message after them", () => {
    const steps = cleanFlowSteps([
      { text: "Segundo", buttons: [{ text: "Sigue", next: true }, { text: "Web", url: "ejemplo.com" }] },
      { text: "Tercero", buttons: [{ text: "Sigue", next: true }] },
    ]);
    expect(steps[0].buttons).toEqual([{ text: "Sigue", next: true }, { text: "Web", url: "https://ejemplo.com/" }]);
    expect(steps[1].buttons).toEqual([]);
  });

  it("drops empty messages and keeps at most 15 messages in total", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ text: `Mensaje ${i}`, buttons: [] }));
    expect(cleanFlowSteps([{ text: "  ", buttons: [] }, ...many])).toHaveLength(MAX_FLOW_MESSAGES - 1);
    expect(cleanFlowSteps("nope")).toEqual([]);
  });

  it("the first message only keeps «next» buttons when a follow-up exists", () => {
    const raw = [{ text: "Abrir", next: true }];
    expect(cleanFirstButtons(raw, true)).toEqual([{ text: "Abrir", next: true }]);
    expect(cleanFirstButtons(raw, false)).toEqual([]);
  });

  it("round-trips the button payload and rejects anything else", () => {
    expect(parseFlowPayload(flowPayload("cmabc12345678", 3))).toEqual({ ruleId: "cmabc12345678", index: 3 });
    expect(parseFlowPayload("otra cosa")).toBeNull();
    expect(parseFlowPayload("cf:cmabc12345678:0")).toBeNull();
    expect(parseFlowPayload("cf:cmabc12345678:15")).toBeNull();
  });
});

describe("flow pauses", () => {
  it("snaps a pause to the ones that can be chosen and keeps it only when set", () => {
    const steps = cleanFlowSteps([
      { text: "Uno", buttons: [], delay: 7 },
      { text: "Dos", buttons: [], delay: 99999999 },
      { text: "Tres", buttons: [] },
    ]);
    expect(steps[0].delay).toBe(5);
    expect(steps[1].delay).toBe(82800);
    expect(steps[2].delay).toBeUndefined();
  });

  it("a message that goes on by itself loses its «siguiente» button, and the last one cannot go on", () => {
    const steps = cleanFlowSteps([
      { text: "Uno", auto: true, buttons: [{ text: "Sigue", next: true }, { text: "Web", url: "a.com" }] },
      { text: "Dos", auto: true, buttons: [] },
    ]);
    expect(steps[0].auto).toBe(true);
    expect(steps[0].buttons).toEqual([{ text: "Web", url: "https://a.com/" }]);
    expect(steps[1].auto).toBeUndefined();
  });
});
