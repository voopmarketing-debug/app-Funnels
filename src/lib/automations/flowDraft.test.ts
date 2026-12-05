import { describe, expect, it } from "vitest";
import { DraftSchema, draftToFlow, type Draft } from "./flowDraft";

const base: Draft = {
  name: "Precios y seguimiento",
  trigger: { kind: "keywords", keywords: ["precio"] },
  start: "saludo",
  steps: [
    { id: "saludo", type: "message", text: "Hola [nombre del lead]", next: "opciones" },
    { id: "opciones", type: "buttons", text: "¿Qué prefieres?", buttons: [{ title: "Agendar", next: "agenda" }, { title: "Después", next: "fin" }] },
    { id: "agenda", type: "message", text: "Aquí: [enlace de agenda]", next: "etiqueta" },
    { id: "etiqueta", type: "tag", tag: "Quiere cita", next: "aviso" },
    { id: "aviso", type: "notify", text: "Quiere cita", next: "fin" },
    { id: "fin", type: "stop" },
  ],
  summary: "Responde por precio.",
};

describe("draftToFlow", () => {
  it("turns an outline into a valid flow with the right trigger", () => {
    const r = draftToFlow(base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.triggers).toEqual([{ type: "message", keywords: ["precio"], match: "contains" }]);
    expect(r.flow.start).toBe("saludo");
    const buttons = r.flow.steps.opciones;
    expect(buttons.type === "message" && buttons.buttons?.map((b) => b.next)).toEqual(["agenda", "fin"]);
  });

  it("ignores arrows to steps that do not exist and renames odd ids", () => {
    const r = draftToFlow({ ...base, steps: [{ id: "paso uno!", type: "message", text: "Hola", next: "nada" }], start: "paso uno!" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.flow.steps)).toEqual(["paso_uno_"]);
  });

  it("falls back to a new-conversation trigger when the keywords are missing", () => {
    const r = draftToFlow({ ...base, trigger: { kind: "keywords", keywords: [] } });
    expect(r.ok && r.triggers).toEqual([{ type: "new_conversation" }]);
  });

  it("rejects steps with missing content and repeated ids", () => {
    expect(draftToFlow({ ...base, steps: [{ id: "a", type: "message" }], start: "a" }).ok).toBe(false);
    expect(draftToFlow({ ...base, steps: [{ id: "a", type: "buttons", text: "x", buttons: [{ title: "Solo uno" }] }], start: "a" }).ok).toBe(false);
    expect(draftToFlow({ ...base, steps: [base.steps[0], base.steps[0]] }).ok).toBe(false);
  });

  it("the schema accepts what the model is told to send", () => {
    expect(DraftSchema.safeParse(base).success).toBe(true);
    expect(DraftSchema.safeParse({ ...base, steps: [] }).success).toBe(true); // an empty draft is refused later, with a reason
  });

  it("trims and clamps instead of losing the draft (a 24 hour wait, an over-long button)", () => {
    const draft = {
      ...base,
      steps: [
        { id: "a", type: "message" as const, text: "Hola", next: "b" },
        { id: "b", type: "wait" as const, amount: 24, unit: "hours" as const, next: "c" },
        { id: "c", type: "buttons" as const, text: "¿Reagendamos?", buttons: [{ title: "Reagendar mi cita ahora mismo" }, { title: "No, gracias" }] },
      ],
      start: "a",
    };
    expect(DraftSchema.safeParse(draft).success).toBe(true);
    const built = draftToFlow(draft);
    expect(built.ok).toBe(true);
    if (built.ok) {
      const wait = built.flow.steps.b;
      expect(wait.type === "pause" && wait.amount).toBe(12);
    }
  });

  it("explains what cannot be built as a flow instead of failing", () => {
    const built = draftToFlow({ ...base, steps: [], unsupported: "Los recordatorios antes de la cita se arman en «Automatizaciones listas»." });
    expect(built).toEqual({ ok: false, error: "Los recordatorios antes de la cita se arman en «Automatizaciones listas»." });
  });
});
