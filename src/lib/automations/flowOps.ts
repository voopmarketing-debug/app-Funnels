import { z } from "zod";
import { checkFlow, checkTriggers, pauseMs, type Flow, type Step, type Trigger } from "./flow";
import { addStep, continuationKey, removeStep, stepTitle, updateStep } from "./flowEdit";

// Small, named changes to a flow that already exists ("cambia el saludo",
// "espera 2 horas en vez de 1", "agrega un mensaje después de este"). The
// assistant proposes them; they are applied here, one at a time, with the same
// editing functions as the visual editor, and the result is checked like any
// flow. Nothing is saved from this file.

export const FlowOpSchema = z.object({
  op: z.enum(["set_text", "set_wait", "set_button_title", "set_tag", "add_message_after", "add_wait_after", "remove_step", "rename_flow", "set_keywords"]),
  stepId: z.string().max(40).nullish().describe("El id del paso (míralo con get_flow)"),
  text: z.string().max(1000).nullish().describe("set_text y add_message_after: el texto"),
  amount: z.number().int().min(1).max(365).nullish().describe("set_wait y add_wait_after: cuánto"),
  unit: z.enum(["minutes", "hours", "days"]).nullish(),
  buttonIndex: z.number().int().min(0).max(9).nullish().describe("set_button_title: posición del botón u opción, empezando en 0"),
  title: z.string().max(24).nullish().describe("set_button_title: el nuevo texto del botón (máx. 20 letras; 24 en un menú de lista)"),
  tag: z.string().max(40).nullish().describe("set_tag: la etiqueta nueva"),
  name: z.string().max(80).nullish().describe("rename_flow: el nombre nuevo"),
  keywords: z.array(z.string().max(60)).max(20).nullish().describe("set_keywords: las palabras que disparan el flujo"),
});
export type FlowOp = z.infer<typeof FlowOpSchema>;

export type FlowDoc = { name: string; triggers: Trigger[]; flow: Flow };
export type OpsResult = ({ ok: true; changes: string[]; removedStepIds: string[] } & FlowDoc) | { ok: false; error: string };

const fail = (error: string): OpsResult => ({ ok: false, error });
const clip = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);
const needsStep = (op: FlowOp, flow: Flow): Step | string => {
  if (!op.stepId) return "Falta el id del paso.";
  return flow.steps[op.stepId] ?? `El paso «${op.stepId}» no existe en este flujo.`;
};

const HOURS_20 = 20 * 3_600_000;

export function applyFlowOps(doc: FlowDoc, ops: FlowOp[]): OpsResult {
  let { name, triggers, flow } = doc;
  const changes: string[] = [];
  const removed: string[] = [];

  for (const op of ops) {
    switch (op.op) {
      case "set_text": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        const text = op.text?.trim();
        if (!text) return fail("Falta el texto nuevo.");
        let next: Step;
        if (step.type === "message") {
          if (step.asTemplate) return fail(`El paso «${step.id}» envía una plantilla aprobada por Meta: su texto no se cambia aquí. Hay que crear otra plantilla y elegirla en el editor.`);
          next = { ...step, text };
        } else if (step.type === "list" || step.type === "comment" || step.type === "internal") next = { ...step, text };
        else if (step.type === "validation") next = { ...step, prompt: text };
        else return fail(`El paso «${step.id}» (${step.type}) no tiene un texto que cambiar así.`);
        const result = updateStep(flow, next, { prune: false });
        if (!result.ok) return fail(result.error);
        flow = result.flow;
        changes.push(`Cambia el texto de «${step.id}» a: ${clip(text, 120)}`);
        break;
      }
      case "set_wait": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        if (step.type !== "pause") return fail(`El paso «${step.id}» no es una espera.`);
        if (!op.amount || !op.unit) return fail("Falta cuánto tiempo esperar.");
        const result = updateStep(flow, { ...step, amount: op.amount, unit: op.unit }, { prune: false });
        if (!result.ok) return fail(result.error);
        flow = result.flow;
        changes.push(`Cambia la espera de «${step.id}» a ${op.amount} ${op.unit === "minutes" ? "minutos" : op.unit === "hours" ? "horas" : "días"}`);
        break;
      }
      case "set_button_title": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        const title = op.title?.trim();
        const index = op.buttonIndex ?? -1;
        if (!title || index < 0) return fail("Falta la posición del botón o su texto nuevo.");
        if (step.type === "message" && step.buttons?.[index]) {
          if (title.length > 20) return fail("Un botón admite máximo 20 letras.");
          const buttons = step.buttons.map((b, i) => (i === index ? { ...b, title } : b));
          if (new Set(buttons.map((b) => b.title.toLowerCase())).size !== buttons.length) return fail("Dos botones quedarían con el mismo texto.");
          const result = updateStep(flow, { ...step, buttons }, { prune: false });
          if (!result.ok) return fail(result.error);
          flow = result.flow;
        } else if (step.type === "list" && step.rows[index]) {
          if (title.length > 24) return fail("Una opción del menú admite máximo 24 letras.");
          const result = updateStep(flow, { ...step, rows: step.rows.map((r, i) => (i === index ? { ...r, title } : r)) }, { prune: false });
          if (!result.ok) return fail(result.error);
          flow = result.flow;
        } else return fail(`El paso «${step.id}» no tiene un botón u opción en la posición ${index}.`);
        changes.push(`Cambia el botón ${index + 1} de «${step.id}» a «${title}»`);
        break;
      }
      case "set_tag": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        const tag = op.tag?.trim();
        if (step.type !== "actions" || !tag) return fail(`El paso «${step.id}» no pone una etiqueta, o falta la etiqueta nueva.`);
        const at = step.actions.findIndex((a) => a.kind === "add_tag" || a.kind === "remove_tag");
        if (at === -1) return fail(`El paso «${step.id}» no tiene una acción de etiqueta.`);
        const result = updateStep(flow, { ...step, actions: step.actions.map((a, i) => (i === at && (a.kind === "add_tag" || a.kind === "remove_tag") ? { ...a, tag } : a)) }, { prune: false });
        if (!result.ok) return fail(result.error);
        flow = result.flow;
        changes.push(`Cambia la etiqueta de «${step.id}» a «${tag}»`);
        break;
      }
      case "add_message_after":
      case "add_wait_after": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        const key = continuationKey(step);
        if (!key) return fail(`Después del paso «${step.id}» no se puede agregar nada: termina el flujo.`);
        const isMessage = op.op === "add_message_after";
        if (isMessage && !op.text?.trim()) return fail("Falta el texto del mensaje nuevo.");
        if (!isMessage && (!op.amount || !op.unit)) return fail("Falta cuánto tiempo esperar.");
        const added = addStep(flow, step.id, key, isMessage ? "message" : "pause");
        if (!added.ok || !added.id) return fail(added.ok ? "No se pudo agregar el paso." : added.error);
        const fresh = added.flow.steps[added.id];
        const after = "next" in fresh ? fresh.next : undefined;
        const built: Step = isMessage ? { id: added.id, type: "message", text: (op.text as string).trim(), ...(after ? { next: after } : {}) } : { id: added.id, type: "pause", amount: op.amount as number, unit: op.unit as "minutes" | "hours" | "days", ...(after ? { next: after } : {}) };
        const result = updateStep(added.flow, built, { prune: false });
        if (!result.ok) return fail(result.error);
        flow = result.flow;
        changes.push(isMessage ? `Agrega un mensaje después de «${step.id}»: ${clip(op.text as string, 120)}` : `Agrega una espera de ${op.amount} ${op.unit} después de «${step.id}»`);
        break;
      }
      case "remove_step": {
        const step = needsStep(op, flow);
        if (typeof step === "string") return fail(step);
        const label = stepTitle(step);
        const result = removeStep(flow, step.id, { prune: false });
        if (!result.ok) return fail(result.error);
        flow = result.flow;
        removed.push(step.id);
        changes.push(`Quita el paso «${step.id}» (${label})`);
        break;
      }
      case "rename_flow": {
        const next = op.name?.trim();
        if (!next) return fail("Falta el nombre nuevo.");
        name = next;
        changes.push(`Cambia el nombre del flujo a «${next}»`);
        break;
      }
      case "set_keywords": {
        const words = (op.keywords ?? []).map((k) => k.trim()).filter(Boolean);
        if (words.length === 0) return fail("Faltan las palabras.");
        const at = triggers.findIndex((t) => t.type === "message");
        if (at === -1) return fail("Este flujo no empieza por palabras clave, así que no hay palabras que cambiar.");
        triggers = triggers.map((t, i) => (i === at && t.type === "message" ? { ...t, keywords: words } : t));
        changes.push(`Cambia las palabras que lo disparan: ${words.join(", ")}`);
        break;
      }
    }
  }

  // A message added after a long wait can only go out inside WhatsApp's 24 hours.
  const longWait = Object.values(flow.steps).some((s) => s.type === "pause" && !s.anchor && pauseMs(s) >= HOURS_20);
  if (longWait && ops.some((o) => o.op === "add_message_after")) changes.push("Ojo: este flujo tiene esperas largas. Un mensaje de texto que salga pasadas 24 horas del último mensaje del cliente no se envía; ahí hace falta una plantilla.");

  const checkedFlow = checkFlow(flow);
  if (!checkedFlow.ok) return fail(`Con ese cambio el flujo quedaría mal armado: ${checkedFlow.errors[0]}`);
  const checkedTriggers = checkTriggers(triggers);
  if (!checkedTriggers.ok) return fail(`Con ese cambio los disparadores quedarían mal: ${checkedTriggers.errors[0]}`);
  return { ok: true, name, triggers: checkedTriggers.triggers, flow: checkedFlow.flow, changes, removedStepIds: removed };
}
