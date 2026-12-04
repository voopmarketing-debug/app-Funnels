import { describe, expect, it } from "vitest";
import { checkFlow, checkTriggers, type Flow, type Trigger } from "./flow";
import { applyFlowOps, type FlowOp } from "./flowOps";

const flow = (checkFlow({
  start: "hola",
  steps: {
    hola: { id: "hola", type: "message", text: "Hola [nombre del lead]", next: "opciones" },
    opciones: { id: "opciones", type: "message", text: "¿Qué prefieres?", buttons: [{ id: "a", title: "Agendar", next: "agenda" }, { id: "b", title: "Después", next: "fin" }] },
    agenda: { id: "agenda", type: "message", text: "Agenda aquí", next: "espera" },
    espera: { id: "espera", type: "pause", amount: 1, unit: "hours", next: "tag" },
    tag: { id: "tag", type: "actions", actions: [{ kind: "add_tag", tag: "Quiere cita" }] },
    fin: { id: "fin", type: "stop" },
    plantilla: { id: "plantilla", type: "message", text: "Texto de plantilla", asTemplate: true, templateId: "t1" },
  },
}) as { ok: true; flow: Flow }).flow;
const triggers = (checkTriggers([{ type: "message", keywords: ["precio"] }]) as { ok: true; triggers: Trigger[] }).triggers;
const doc = { name: "Mi flujo", triggers, flow };
const run = (...ops: FlowOp[]) => applyFlowOps(doc, ops);

describe("applyFlowOps", () => {
  it("changes a text, a wait, a button, a tag, the name and the keywords", () => {
    const r = run(
      { op: "set_text", stepId: "hola", text: "¡Hola [nombre del lead]! Bienvenido" },
      { op: "set_wait", stepId: "espera", amount: 2, unit: "hours" },
      { op: "set_button_title", stepId: "opciones", buttonIndex: 1, title: "Más tarde" },
      { op: "set_tag", stepId: "tag", tag: "Interesado" },
      { op: "rename_flow", name: "Nuevo nombre" },
      { op: "set_keywords", keywords: ["precio", "costo"] },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.flow.steps.hola).toMatchObject({ text: "¡Hola [nombre del lead]! Bienvenido" });
    expect(r.flow.steps.espera).toMatchObject({ amount: 2, unit: "hours" });
    expect((r.flow.steps.opciones as { buttons: { title: string }[] }).buttons[1].title).toBe("Más tarde");
    expect(r.flow.steps.tag).toMatchObject({ actions: [{ kind: "add_tag", tag: "Interesado" }] });
    expect(r.name).toBe("Nuevo nombre");
    expect(r.triggers).toEqual([{ type: "message", keywords: ["precio", "costo"] }]);
    expect(r.changes).toHaveLength(6);
  });

  it("adds a message and a wait in the middle of a chain without losing the rest", () => {
    const r = run({ op: "add_message_after", stepId: "agenda", text: "Te esperamos" }, { op: "add_wait_after", stepId: "hola", amount: 5, unit: "minutes" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.flow.steps.agenda).toHaveProperty("next");
    const added = (r.flow.steps.agenda as { next: string }).next;
    expect(r.flow.steps[added]).toMatchObject({ type: "message", text: "Te esperamos", next: "espera" });
    expect(Object.keys(r.flow.steps).length).toBe(Object.keys(flow.steps).length + 2);
  });

  it("removes a step and joins the chain", () => {
    const r = run({ op: "remove_step", stepId: "agenda" });
    expect(r.ok && r.flow.steps.opciones).toMatchObject({ buttons: [{ next: "espera" }, { next: "fin" }] });
    expect(r.ok && r.removedStepIds).toEqual(["agenda"]);
  });

  it("explains what cannot be done", () => {
    expect(run({ op: "set_text", stepId: "plantilla", text: "Nuevo" })).toMatchObject({ ok: false, error: expect.stringMatching(/plantilla/) });
    expect(run({ op: "set_text", stepId: "nada", text: "x" })).toMatchObject({ ok: false });
    expect(run({ op: "set_wait", stepId: "hola", amount: 1, unit: "hours" })).toMatchObject({ ok: false });
    expect(run({ op: "add_message_after", stepId: "fin", text: "x" })).toMatchObject({ ok: false, error: expect.stringMatching(/termina/) });
    expect(run({ op: "set_button_title", stepId: "opciones", buttonIndex: 0, title: "Después" })).toMatchObject({ ok: false });
    expect(run({ op: "set_button_title", stepId: "opciones", buttonIndex: 0, title: "Un texto demasiado largo para un botón" })).toMatchObject({ ok: false });
  });

  it("does not touch the original flow", () => {
    run({ op: "set_text", stepId: "hola", text: "Otro" });
    expect(flow.steps.hola).toMatchObject({ text: "Hola [nombre del lead]" });
  });
});
