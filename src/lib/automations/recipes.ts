import { z } from "zod";
import { MAX_PAUSE_MS, checkFlow, checkTriggers, pauseMs, type Flow, type Step, type Trigger } from "./flow";

// Ready-made automations ("recetas"): the person picks what to send and when,
// and this builds an ordinary flow from it (the same kind the visual editor
// opens and edits). Two kinds:
//  - stage_sequence: when a contact enters a stage, send a template after a
//    wait, and optionally more after further waits; each one only goes if the
//    contact is still in the stage and (optionally) has not answered.
//  - appointment_sequence: reminders a set time before the appointment.
// They only ever wait on timers, so they run in the background.

/** The sending hours of "no enviar de noche" (business time). */
export const QUIET_HOURS = { from: 8, to: 18 } as const;
export const MAX_STAGE_MESSAGES = 4;
export const MAX_REMINDERS = 3;

const Unit = z.enum(["minutes", "hours", "days"]);
const Message = z.object({
  templateId: z.string().min(1).max(40),
  /** The template's body as it reads: the card in the editor shows it. */
  body: z.string().trim().min(1).max(1000),
  amount: z.number().int().min(0).max(365),
  unit: Unit,
});
export type RecipeMessage = z.infer<typeof Message>;

export const RecipeInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("stage_sequence"),
    name: z.string().trim().min(1).max(80),
    stageId: z.string().min(1).max(40),
    messages: z.array(Message).min(1).max(MAX_STAGE_MESSAGES),
    stopOnReply: z.boolean(),
    /** Stop when the contact books an appointment (what the follow-up was after). */
    stopOnAppointment: z.boolean().optional(),
    /** Stop when the contact gets this tag (for example «Compró»). */
    stopTag: z.string().trim().max(40).nullish(),
    quietHours: z.boolean(),
    moveToStageId: z.string().min(1).max(40).nullish(),
  }),
  z.object({
    kind: z.literal("appointment_sequence"),
    name: z.string().trim().min(1).max(80),
    messages: z.array(Message.extend({ amount: z.number().int().min(1).max(365) })).min(1).max(MAX_REMINDERS),
  }),
]);
export type RecipeInput = z.infer<typeof RecipeInputSchema>;

export type BuiltRecipe = { triggers: Trigger[]; definition: Flow };

const waitMs = (m: RecipeMessage) => pauseMs({ amount: m.amount, unit: m.unit });

/** What is wrong with the input that the schema alone cannot say; empty when it can be built. */
export function recipeProblems(input: RecipeInput): string[] {
  const problems: string[] = [];
  for (const m of input.messages) if (waitMs(m) > MAX_PAUSE_MS) problems.push("Una espera no puede pasar de 30 días.");
  if (input.kind === "stage_sequence") {
    if (input.messages.slice(1).some((m) => m.amount === 0)) problems.push("Solo el primer mensaje puede salir de inmediato; los demás necesitan una espera.");
  }
  if (input.kind === "appointment_sequence") {
    const times = input.messages.map(waitMs);
    if (new Set(times).size !== times.length) problems.push("Dos recordatorios no pueden salir al mismo tiempo.");
  }
  return problems;
}

type StepMap = Record<string, Step>;

function stageSequence(input: Extract<RecipeInput, { kind: "stage_sequence" }>): BuiltRecipe {
  const steps: StepMap = {};
  steps.end = { id: "end", type: "stop" };
  const tail = input.moveToStageId ? "move" : undefined;
  if (input.moveToStageId) steps.move = { id: "move", type: "actions", actions: [{ kind: "move_stage", stageId: input.moveToStageId }] };

  let start = "";
  input.messages.forEach((m, i) => {
    const send = `send_${i}`;
    const next = i + 1 < input.messages.length ? (input.messages[i + 1].amount > 0 ? `wait_${i + 1}` : `send_${i + 1}`) : tail;
    steps[send] = { id: send, type: "message", text: m.body, templateId: m.templateId, asTemplate: true, ...(next ? { next } : {}) };
    let entry = send;
    if (m.amount > 0) {
      const wait = `wait_${i}`;
      const check = `check_${i}`;
      steps[wait] = { id: wait, type: "pause", amount: m.amount, unit: m.unit, ...(input.quietHours ? { between: { ...QUIET_HOURS } } : {}), next: check };
      steps[check] = {
        id: check,
        type: "condition",
        match: "all",
        // Before each send: still in the stage, and none of the "got what they wanted" exits has happened.
        rules: [
          { field: "stage", op: "is", value: input.stageId },
          ...(input.stopOnReply ? [{ field: "replied" as const, op: "no" as const }] : []),
          ...(input.stopOnAppointment ? [{ field: "appointment" as const, op: "missing" as const }] : []),
          ...(input.stopTag?.trim() ? [{ field: "tag" as const, op: "has_not" as const, value: input.stopTag.trim() }] : []),
        ],
        yes: send,
        no: "end",
      };
      entry = wait;
    }
    if (i === 0) start = entry;
  });
  return { triggers: [{ type: "stage_changed", stageId: input.stageId }], definition: { start, steps } };
}

function appointmentSequence(input: Extract<RecipeInput, { kind: "appointment_sequence" }>): BuiltRecipe {
  // The earliest reminder (the longest time before the appointment) goes first.
  const ordered = [...input.messages].sort((a, b) => waitMs(b) - waitMs(a));
  const steps: StepMap = {};
  ordered.forEach((m, i) => {
    const wait = `wait_${i}`;
    const send = `send_${i}`;
    const next = i + 1 < ordered.length ? `wait_${i + 1}` : undefined;
    steps[wait] = { id: wait, type: "pause", amount: m.amount, unit: m.unit, anchor: "appointment", next: send };
    steps[send] = { id: send, type: "message", text: m.body, templateId: m.templateId, asTemplate: true, ...(next ? { next } : {}) };
  });
  return { triggers: [{ type: "appointment_booked" }], definition: { start: "wait_0", steps } };
}

/** The flow and triggers for a recipe. Throws if the result is not a valid flow (a bug here, not user input). */
export function buildRecipe(input: RecipeInput): BuiltRecipe {
  const built = input.kind === "stage_sequence" ? stageSequence(input) : appointmentSequence(input);
  const flow = checkFlow(built.definition);
  const triggers = checkTriggers(built.triggers);
  if (!flow.ok || !triggers.ok) throw new Error(`Receta inválida: ${[...(flow.ok ? [] : flow.errors), ...(triggers.ok ? [] : triggers.errors)][0]}`);
  return built;
}
