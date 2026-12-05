import { nextIds, type Action, type Flow, type Step, type StepType, type Trigger } from "./flow";

// The operations the flow editor performs, as plain functions on the flow:
// add a step into a slot, remove one without breaking the chain, change one,
// and lay the flow out as a tree for drawing. Nothing here touches the
// database or React, so every rule is tested on its own.

/** A place where a step can lead to the next one (the "arrow" coming out of it). */
export type Slot = { key: string; label: string; target: string | null };

const t = (v: string | null | undefined) => v ?? null;

/** The arrows coming out of a step, in the order they are drawn. */
export function slotsOf(step: Step): Slot[] {
  switch (step.type) {
    case "message":
      return [...(step.buttons ?? []).map((b) => ({ key: `button:${b.id}`, label: b.title, target: t(b.next) })), { key: "next", label: step.buttons?.length ? "Otra respuesta" : "Después", target: t(step.next) }];
    case "list":
      return [...step.rows.map((r) => ({ key: `row:${r.id}`, label: r.title, target: t(r.next) })), { key: "otherwise", label: "Otra respuesta", target: t(step.otherwise) }];
    case "ai_condition":
      return [...step.outcomes.map((o) => ({ key: `outcome:${o.id}`, label: o.label, target: t(o.next) })), { key: "otherwise", label: "Ninguna de las anteriores", target: t(step.otherwise) }];
    case "condition":
      return [
        { key: "yes", label: "Sí se cumple", target: t(step.yes) },
        { key: "no", label: "No se cumple", target: t(step.no) },
      ];
    case "validation":
      return [
        { key: "ok", label: "Respuesta válida", target: t(step.ok) },
        { key: "fail", label: "Sigue sin ser válida", target: t(step.fail) },
      ];
    case "goto":
    case "start_flow":
    case "stop":
      return [];
    default:
      return [{ key: "next", label: "Después", target: t(step.next) }];
  }
}

/** The step with the arrow `key` pointed at `target` (null removes the arrow). */
export function withSlot(step: Step, key: string, target: string | null): Step {
  const value = target ?? undefined;
  switch (step.type) {
    case "message":
      if (key.startsWith("button:")) return { ...step, buttons: (step.buttons ?? []).map((b) => (`button:${b.id}` === key ? { ...b, next: value } : b)) };
      return key === "next" ? { ...step, next: value } : step;
    case "list":
      if (key.startsWith("row:")) return { ...step, rows: step.rows.map((r) => (`row:${r.id}` === key ? { ...r, next: value } : r)) };
      return key === "otherwise" ? { ...step, otherwise: value } : step;
    case "ai_condition":
      if (key.startsWith("outcome:")) return { ...step, outcomes: step.outcomes.map((o) => (`outcome:${o.id}` === key ? { ...o, next: value } : o)) };
      return key === "otherwise" ? { ...step, otherwise: value } : step;
    case "condition":
      return key === "yes" ? { ...step, yes: value } : key === "no" ? { ...step, no: value } : step;
    case "validation":
      return key === "ok" ? { ...step, ok: value } : key === "fail" ? { ...step, fail: value } : step;
    case "goto":
    case "start_flow":
    case "stop":
      return step;
    default:
      return key === "next" ? { ...step, next: value } : step;
  }
}

/** Where the rest of a chain goes when a step is put in front of it. */
export function continuationKey(step: Step): string | null {
  switch (step.type) {
    case "condition":
      return "yes";
    case "validation":
      return "ok";
    case "ai_condition":
      return "otherwise";
    case "list":
      return "otherwise";
    case "goto":
    case "start_flow":
    case "stop":
      return null;
    default:
      return "next";
  }
}

/** Steps that end the flow: nothing can come after them. */
export const TERMINAL_TYPES: StepType[] = ["goto", "start_flow", "stop"];

export type EditContext = {
  /** Another flow to hand the chat to, offered as the default of a new "Iniciar otro flujo" step. */
  otherAutomationId?: string;
};

/** A new step with sensible starting content, so the editor never shows an empty form. */
export function defaultStep(type: StepType, id: string, flow: Flow, ctx: EditContext = {}): Step {
  switch (type) {
    case "message":
      // A new message is a template to pick; the text is filled in when one is chosen.
      return { id, type, asTemplate: true, text: "Elige una plantilla" };
    case "reaction":
      return { id, type, emoji: "👍" };
    case "comment":
      return { id, type, text: "Escribe aquí la nota para el equipo." };
    case "internal":
      return { id, type, text: "Hay que atender a [nombre del lead]." };
    case "list":
      return {
        id,
        type,
        text: "¿Qué te interesa? Elige una opción.",
        buttonText: "Ver opciones",
        rows: [
          { id: "op1", title: "Opción 1" },
          { id: "op2", title: "Opción 2" },
        ],
      };
    case "ai_condition":
      return {
        id,
        type,
        question: "¿El cliente quiere agendar una cita?",
        outcomes: [
          { id: "si", label: "Sí quiere" },
          { id: "no", label: "No quiere" },
        ],
      };
    case "pause":
      return { id, type, amount: 10, unit: "minutes" };
    case "actions":
      return { id, type, actions: [{ kind: "add_tag", tag: "Nuevo" }] };
    case "condition":
      return { id, type, match: "all", rules: [{ field: "email", op: "missing" }] };
    case "validation":
      return { id, type, kind: "email", prompt: "¿Cuál es tu correo electrónico?", saveTo: "email" };
    case "goto":
      return { id, type, target: flow.start };
    case "start_flow":
      return { id, type, automationId: ctx.otherAutomationId ?? "" };
    case "http":
      return { id, type, url: "https://", method: "POST" };
    case "round_robin":
      return { id, type, pipelineIds: [] };
    case "stop":
      return { id, type };
  }
}

/** The next free id for a step of this kind: message_1, message_2… */
export function newStepId(flow: Flow, type: StepType): string {
  for (let n = 1; ; n++) {
    const id = `${type}_${n}`;
    if (!flow.steps[id]) return id;
  }
}

/** Every step id a step anywhere in the flow points at, including `goto` targets. */
function pointsAt(flow: Flow, id: string): { stepId: string; key: string }[] {
  const out: { stepId: string; key: string }[] = [];
  for (const step of Object.values(flow.steps)) {
    for (const slot of slotsOf(step)) if (slot.target === id) out.push({ stepId: step.id, key: slot.key });
  }
  return out;
}

/** Drops every step nothing leads to any more. */
export function pruneUnreachable(flow: Flow): Flow {
  const seen = new Set<string>();
  const queue = [flow.start];
  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (seen.has(id) || !flow.steps[id]) continue;
    seen.add(id);
    queue.push(...nextIds(flow.steps[id]));
  }
  const steps = Object.fromEntries(Object.entries(flow.steps).filter(([id]) => seen.has(id)));
  const layout = flow.layout ? Object.fromEntries(Object.entries(flow.layout).filter(([id]) => seen.has(id))) : undefined;
  return { start: flow.start, steps, ...(layout ? { layout } : {}) };
}

export type EditResult = { ok: true; flow: Flow; id?: string } | { ok: false; error: string };

/**
 * Puts a new step into the arrow `key` of `parentId`. Whatever was after that
 * arrow stays after the new step, so adding in the middle of a chain never
 * loses the rest of it. A step that ends the flow can only go at the end.
 */
export function addStep(flow: Flow, parentId: string, key: string, type: StepType, ctx: EditContext = {}): EditResult {
  const parent = flow.steps[parentId];
  if (!parent) return { ok: false, error: "El paso donde querías agregar ya no existe." };
  const slot = slotsOf(parent).find((s) => s.key === key);
  if (!slot) return { ok: false, error: "Ese lugar ya no existe." };
  if (TERMINAL_TYPES.includes(type) && slot.target) return { ok: false, error: "Este paso termina el flujo: solo se puede poner al final de un camino." };

  const id = newStepId(flow, type);
  let step = defaultStep(type, id, flow, ctx);
  const rest = slot.target;
  const carry = continuationKey(step);
  if (rest && carry) step = withSlot(step, carry, rest);
  const steps = { ...flow.steps, [id]: step, [parentId]: withSlot(parent, key, id) };
  return { ok: true, flow: { ...flow, steps }, id };
}

/**
 * Removes a step and joins the chain back up: whatever pointed at it now points
 * at what came after it. The branches it had of its own (buttons, conditions)
 * go away with it. The only step of a flow can't be removed.
 */
export function removeStep(flow: Flow, id: string, opts: { prune?: boolean } = {}): EditResult {
  const step = flow.steps[id];
  if (!step) return { ok: false, error: "Ese paso ya no existe." };
  if (Object.keys(flow.steps).length === 1) return { ok: false, error: "Un flujo necesita al menos un paso." };

  const carry = continuationKey(step);
  const after = carry ? (slotsOf(step).find((s) => s.key === carry)?.target ?? null) : null;
  const steps = { ...flow.steps };
  delete steps[id];
  for (const ref of pointsAt(flow, id)) {
    if (ref.stepId === id) continue;
    steps[ref.stepId] = withSlot(steps[ref.stepId], ref.key, after);
  }
  // A jump to the removed step goes where the chain went on, or to the start.
  for (const other of Object.values(steps)) {
    if (other.type === "goto" && other.target === id) steps[other.id] = { ...other, target: after ?? flow.start };
  }
  let start = flow.start;
  if (id === flow.start) {
    if (!after) return { ok: false, error: "No puedes quitar el primer paso si no hay otro después de él." };
    start = after;
  }
  return { ok: true, flow: finish({ ...flow, start, steps }, opts.prune) };
}

/**
 * The tree editor drops every step nothing leads to; the free canvas keeps
 * them (a card can sit there unconnected while it is being placed), so it
 * only forgets the positions of steps that are gone.
 */
function finish(flow: Flow, prune = true): Flow {
  if (prune) return pruneUnreachable(flow);
  if (!flow.layout) return flow;
  return { ...flow, layout: Object.fromEntries(Object.entries(flow.layout).filter(([id]) => flow.steps[id])) };
}

/** Replaces a step with an edited copy of itself. Arrows that no longer exist (a deleted button) are cleaned up by the prune. */
export function updateStep(flow: Flow, step: Step, opts: { prune?: boolean } = {}): EditResult {
  if (!flow.steps[step.id]) return { ok: false, error: "Ese paso ya no existe." };
  return { ok: true, flow: finish({ ...flow, steps: { ...flow.steps, [step.id]: step } }, opts.prune) };
}

// ---- Laying the flow out ----

export type TreeNode = {
  step: Step;
  slots: { slot: Slot; child: TreeNode | { ref: string } | null }[];
};

/** The flow as a tree from its first step. A step that two paths lead to is drawn once; the second path shows a reference to it. */
export function buildTree(flow: Flow): TreeNode | null {
  const seen = new Set<string>();
  const walk = (id: string): TreeNode | { ref: string } => {
    if (seen.has(id)) return { ref: id };
    seen.add(id);
    const step = flow.steps[id];
    return { step, slots: slotsOf(step).map((slot) => ({ slot, child: slot.target && flow.steps[slot.target] ? walk(slot.target) : null })) };
  };
  if (!flow.steps[flow.start]) return null;
  return walk(flow.start) as TreeNode;
}

/** A short name for a step in a list of references ("Mensaje: Hola Ana…"). */
export function stepTitle(step: Step): string {
  const clip = (s: string, n = 28) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);
  switch (step.type) {
    case "message":
      return `Mensaje: ${clip(step.text)}`;
    case "list":
      return `Lista: ${clip(step.text)}`;
    case "reaction":
      return `Reacción ${step.emoji}`;
    case "comment":
      return `Comentario: ${clip(step.text)}`;
    case "internal":
      return `Aviso al equipo: ${clip(step.text)}`;
    case "ai_condition":
      return `Condición de IA: ${clip(step.question)}`;
    case "pause":
      return `Pausa de ${step.amount} ${step.unit === "minutes" ? "min" : step.unit === "hours" ? "h" : "días"}${step.anchor === "appointment" ? " antes de la cita" : ""}`;
    case "actions":
      return "Acciones";
    case "condition":
      return "Condición";
    case "validation":
      return `Validación: ${clip(step.prompt)}`;
    case "goto":
      return "Ir a otro paso";
    case "start_flow":
      return "Iniciar otro flujo";
    case "http":
      return "Enviar a una URL";
    case "round_robin":
      return "Round Robin";
    case "stop":
      return "Parar flujo";
  }
}

// ---- Triggers ----

export function defaultTrigger(type: Trigger["type"], firstStageId = ""): Trigger {
  switch (type) {
    case "new_conversation":
      return { type };
    case "message":
      return { type, keywords: ["precio"], match: "contains" };
    case "any_message":
      return { type };
    case "stage_changed":
      return { type, stageId: firstStageId };
    case "tag_added":
      return { type, tag: "Interesado" };
    case "appointment_booked":
      return { type };
  }
}

export const TRIGGER_LABELS: Record<Trigger["type"], string> = {
  new_conversation: "Todos los chats nuevos",
  stage_changed: "Un lead llega a una etapa del CRM",
  message: "El cliente escribe una palabra",
  any_message: "El cliente escribe cualquier mensaje",
  tag_added: "Se pone una etiqueta",
  appointment_booked: "Se agenda una cita",
};

/** A trigger as a short sentence, for the list of flows. */
export function triggerSummary(trigger: Trigger, stageName: (id: string) => string | null, pipelineName: (id: string) => string | null = () => null): string {
  const who = trigger.type === "stage_changed" ? "" : trigger.audience?.stageId ? ` · ${stageName(trigger.audience.stageId) ?? "una etapa"}` : trigger.audience?.pipelineId ? ` · ${pipelineName(trigger.audience.pipelineId) ?? "un embudo"}` : "";
  switch (trigger.type) {
    case "new_conversation":
      return `Chat nuevo${who}`;
    case "message":
      return `Escribe «${trigger.keywords.slice(0, 2).join("», «")}»${trigger.keywords.length > 2 ? "…" : ""}${who}`;
    case "any_message":
      return `Cualquier mensaje${who}`;
    case "stage_changed":
      return `Llega a «${stageName(trigger.stageId) ?? "una etapa"}»`;
    case "tag_added":
      return `Etiqueta «${trigger.tag}»${who}`;
    case "appointment_booked":
      return `Cita agendada${who}`;
  }
}

/** One action as a short sentence for the card ("Etiqueta: Pidió precios"). */
export function actionSummary(action: Action, stageName: (id: string) => string | null = () => null): string {
  switch (action.kind) {
    case "move_stage":
      return `Mueve a «${stageName(action.stageId) ?? "otra etapa"}»`;
    case "add_tag":
      return `Pone la etiqueta «${action.tag}»`;
    case "remove_tag":
      return `Quita la etiqueta «${action.tag}»`;
    case "set_field":
      return action.field === "name" ? `Guarda el nombre: ${action.value}` : action.field === "email" ? `Guarda el correo: ${action.value}` : `Agrega a las notas: ${action.value}`;
    case "pause_ai":
      return "Pausa la IA en este chat";
    case "resume_ai":
      return "Reactiva la IA en este chat";
  }
}
