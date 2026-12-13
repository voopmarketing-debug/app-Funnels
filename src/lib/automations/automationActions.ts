"use server";

import { safeMessage } from "@/lib/safeError";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireActiveAccount, requireFlowEditor } from "@/lib/authz";
import { checkFlow, checkTriggers, MAX_STEPS, type Flow, type Trigger } from "./flow";
import { referenceErrors, type KnownIds } from "./references";
import { buildRecipe, recipeProblems, RecipeInputSchema } from "./recipes";
import { bodyWithTags, readStoredTags } from "@/lib/templateTags";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic } from "@/lib/anthropicClient";
import { recordAnthropicUsage, withAiUsage } from "@/lib/aiUsage";
import { isRateLimited, recordRateLimitEvent } from "@/lib/rateLimit";
import { ASSISTANT_BUDGET_MESSAGE, assistantBudgetState } from "@/lib/assistantBudget";
import { isAgencyAdmin } from "@/lib/authz";
import { z } from "zod";
import { applyFlowOps, FlowOpSchema } from "./flowOps";
import { normalizePhone } from "@/lib/phone";
import { describeAnthropicError } from "@/lib/aiServiceHealth";
import { autoFillFlow, loadBusinessFacts } from "./businessFactsServer";
import { fillFlowHoles, hasHoles } from "./businessFacts";
import { startTestRun } from "./engine";
import { DRAFT_SYSTEM_PROMPT, DraftSchema, draftToFlow } from "./flowDraft";

// Creating, saving, switching on, copying and deleting flows. A flow sends
// WhatsApp messages by itself, so only the owner or the agency can change one.
// Everything the browser sends is checked again here.

export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: string };

const MAX_AUTOMATIONS = 30;
const MAX_NAME = 80;
const MAX_DEFINITION_BYTES = 300_000;

const path = (businessId: string) => `/dashboard/businesses/${businessId}/automatizaciones`;

async function guard(businessId: string, opts: { active?: boolean } = {}): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  try {
    await requireFlowEditor(session.user.id, businessId);
    // Turning a flow on spends WhatsApp messages: it needs an account in good standing.
    if (opts.active) await requireActiveAccount(session.user.id, businessId);
  } catch (err) {
    return { ok: false, error: safeMessage(err, "No tienes permiso para hacer esto") };
  }
  return { ok: true, userId: session.user.id };
}

async function knownIds(businessId: string): Promise<KnownIds> {
  const [stages, pipelines, templates, automations] = await Promise.all([
    prisma.pipelineStage.findMany({ where: { businessId }, select: { id: true } }),
    prisma.pipeline.findMany({ where: { businessId }, select: { id: true } }),
    prisma.messageTemplate.findMany({ where: { businessId, status: "APPROVED" }, select: { id: true } }),
    prisma.automation.findMany({ where: { businessId }, select: { id: true } }),
  ]);
  return {
    stages: new Set(stages.map((s) => s.id)),
    pipelines: new Set(pipelines.map((p) => p.id)),
    templates: new Set(templates.map((t) => t.id)),
    automations: new Set(automations.map((a) => a.id)),
  };
}

/** What stops a flow from being switched on: an incomplete step, a broken arrow, a reference outside the business, no trigger. */
async function flowProblems(businessId: string, selfId: string, triggers: unknown, definition: unknown): Promise<string[]> {
  const t = checkTriggers(triggers);
  const f = checkFlow(definition);
  const problems: string[] = [];
  if (!t.ok) problems.push(...t.errors);
  else if (t.triggers.length === 0) problems.push("Agrega al menos un disparador: qué hace que el flujo empiece.");
  if (!f.ok) problems.push(...f.errors);
  if (t.ok && f.ok) problems.push(...referenceErrors(f.flow, t.triggers, await knownIds(businessId), selfId));
  return problems;
}

const cleanName = (name: unknown) => (typeof name === "string" ? name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME) : "");

function firstFlow(): Flow {
  return { start: "message_1", steps: { message_1: { id: "message_1", type: "message", text: "Hola [nombre del lead], ¿en qué te puedo ayudar?" } } };
}

export async function createAutomation(businessId: string, name: string): Promise<Result<{ id: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const clean = cleanName(name);
  if (!clean) return { ok: false, error: "Ponle un nombre al flujo." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const created = await prisma.automation.create({
    data: { businessId, name: clean, enabled: false, triggers: [{ type: "new_conversation" }] satisfies Trigger[], definition: firstFlow() as unknown as Prisma.InputJsonValue },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id };
}

/** Whether `input` has the shape of a flow at all (a draft may still be incomplete, but it must be a flow). */
function looksLikeFlow(input: unknown): input is Flow {
  if (!input || typeof input !== "object") return false;
  const flow = input as { start?: unknown; steps?: unknown };
  return typeof flow.start === "string" && !!flow.steps && typeof flow.steps === "object" && !Array.isArray(flow.steps);
}

/**
 * Saves a flow as a draft: it may be incomplete while it is being built. A flow
 * that is on and is saved incomplete is switched off, so a half-edited flow
 * never runs. Returns what is still missing.
 */
export async function saveAutomation(businessId: string, id: string, input: { name: string; triggers: unknown; definition: unknown }): Promise<Result<{ enabled: boolean; problems: string[] }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const automation = await prisma.automation.findFirst({ where: { id, businessId } });
  if (!automation) return { ok: false, error: "Este flujo ya no existe." };

  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "Ponle un nombre al flujo." };
  const triggers = checkTriggers(input.triggers);
  if (!triggers.ok) return { ok: false, error: `Revisa los disparadores: ${triggers.errors[0]}` };
  if (!looksLikeFlow(input.definition)) return { ok: false, error: "El flujo no tiene el formato correcto." };
  if (Object.keys(input.definition.steps).length > MAX_STEPS) return { ok: false, error: `Un flujo puede tener hasta ${MAX_STEPS} pasos.` };
  if (JSON.stringify(input.definition).length > MAX_DEFINITION_BYTES) return { ok: false, error: "El flujo es demasiado grande." };

  const problems = await flowProblems(businessId, id, triggers.triggers, input.definition);
  const stillOn = automation.enabled && problems.length === 0;
  await prisma.automation.update({
    where: { id },
    data: { name, triggers: triggers.triggers as unknown as Prisma.InputJsonValue, definition: input.definition as unknown as Prisma.InputJsonValue, enabled: stillOn },
  });
  revalidatePath(path(businessId));
  return { ok: true, enabled: stillOn, problems };
}

export async function setAutomationEnabled(businessId: string, id: string, enabled: boolean): Promise<Result<{ problems: string[] }>> {
  const allowed = await guard(businessId, { active: enabled });
  if (!allowed.ok) return allowed;
  const automation = await prisma.automation.findFirst({ where: { id, businessId } });
  if (!automation) return { ok: false, error: "Este flujo ya no existe." };
  if (enabled) {
    const business = await prisma.business.findUnique({ where: { id: businessId }, select: { wabaAccessToken: true, wabaPhoneNumberId: true } });
    if (!business?.wabaAccessToken || !business.wabaPhoneNumberId) return { ok: false, error: "Conecta tu WhatsApp antes de activar un flujo: sin él no hay a dónde enviar los mensajes." };
    const problems = await flowProblems(businessId, id, automation.triggers, automation.definition);
    if (problems.length > 0) return { ok: false, error: `Todavía le falta algo: ${problems[0]}` };
  }
  await prisma.automation.update({ where: { id }, data: { enabled } });
  revalidatePath(path(businessId));
  return { ok: true, problems: [] };
}

export async function duplicateAutomation(businessId: string, id: string): Promise<Result<{ id: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const source = await prisma.automation.findFirst({ where: { id, businessId } });
  if (!source) return { ok: false, error: "Este flujo ya no existe." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos.` };
  const copy = await prisma.automation.create({
    data: {
      businessId,
      name: `${source.name} (copia)`.slice(0, MAX_NAME),
      enabled: false,
      triggers: source.triggers as Prisma.InputJsonValue,
      definition: source.definition as Prisma.InputJsonValue,
      background: source.background,
      recipe: source.recipe,
    },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: copy.id };
}

export async function deleteAutomation(businessId: string, id: string): Promise<Result> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const removed = await prisma.automation.deleteMany({ where: { id, businessId } });
  if (removed.count === 0) return { ok: false, error: "Este flujo ya no existe." };
  revalidatePath(path(businessId));
  return { ok: true };
}

/**
 * Builds and switches on a ready-made automation ("receta") from what the
 * person chose: which template goes out and how long after. The result is an
 * ordinary flow the visual editor can open.
 */
export async function createRecipeAutomation(businessId: string, raw: unknown): Promise<Result<{ id: string }>> {
  const allowed = await guard(businessId, { active: true });
  if (!allowed.ok) return allowed;
  const parsed = RecipeInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Revisa los datos: falta elegir una plantilla o una espera no es válida." };
  const input = parsed.data;
  const problems = recipeProblems(input);
  if (problems.length > 0) return { ok: false, error: problems[0] };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };

  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { wabaAccessToken: true, wabaPhoneNumberId: true } });
  if (!business?.wabaAccessToken || !business.wabaPhoneNumberId) return { ok: false, error: "Conecta tu WhatsApp antes de activar una automatización: sin él no hay a dónde enviar los mensajes." };

  // The text on each card is the template's own body, never what the browser sent.
  const templates = await prisma.messageTemplate.findMany({
    where: { businessId, status: "APPROVED", id: { in: input.messages.map((m) => m.templateId) } },
    select: { id: true, bodyText: true, variableTags: true },
  });
  const messages = input.messages.map((m) => {
    const t = templates.find((x) => x.id === m.templateId);
    return t ? { ...m, body: bodyWithTags(t.bodyText, readStoredTags(t.variableTags)).slice(0, 1000) } : null;
  });
  if (messages.some((m) => m === null)) return { ok: false, error: "Una de las plantillas ya no está aprobada. Elige otra." };
  const ready = { ...input, messages: messages as NonNullable<(typeof messages)[number]>[] } as typeof input;

  const built = buildRecipe(ready);
  const issues = await flowProblems(businessId, "", built.triggers, built.definition);
  if (issues.length > 0) return { ok: false, error: issues[0] };

  const created = await prisma.automation.create({
    data: {
      businessId,
      name: cleanName(input.name),
      enabled: true,
      triggers: built.triggers as unknown as Prisma.InputJsonValue,
      definition: built.definition as unknown as Prisma.InputJsonValue,
      background: true,
      recipe: input.kind,
    },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id };
}

const DRAFT_MODEL = "claude-sonnet-5";
const DRAFTS_PER_DAY = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "Descríbelo y lo armo": the model fills a small outline from the person's
 * words, which becomes a draft flow to review in the editor (not saved until
 * the person presses Guardar).
 */
export async function draftFlowFromDescription(businessId: string, description: string): Promise<Result<{ name: string; triggers: Trigger[]; flow: Flow; summary: string }>> {
  const allowed = await guard(businessId, { active: true });
  if (!allowed.ok) return allowed;
  const text = String(description ?? "").trim().slice(0, 1200);
  if (text.length < 15) return { ok: false, error: "Cuéntame un poco más: qué debe pasar cuando el cliente escribe y qué quieres que responda." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { planTier: true } });
  if (!(await isAgencyAdmin(allowed.userId)) && (await assistantBudgetState(businessId, business.planTier)).exceeded) return { ok: false, error: ASSISTANT_BUDGET_MESSAGE };
  const limitKey = `flow-draft:${businessId}`;
  if (await isRateLimited(limitKey, DRAFTS_PER_DAY, DAY_MS)) return { ok: false, error: `Llegaste al límite de ${DRAFTS_PER_DAY} flujos con IA por hoy. Puedes seguir con las automatizaciones listas o armar uno a mano.` };

  let draft;
  try {
    const res = await withAiUsage(businessId, "ASSISTANT", async () => {
      const out = await anthropic.messages.parse({
        model: DRAFT_MODEL,
        max_tokens: 4000,
        system: [{ type: "text", text: DRAFT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        output_config: { format: zodOutputFormat(DraftSchema) },
        messages: [{ role: "user", content: `Lo que la persona quiere:\n${text}` }],
      });
      await recordAnthropicUsage(DRAFT_MODEL, out.usage);
      return out;
    });
    draft = res.parsed_output;
  } catch (err) {
    // The reason matters (a bad schema, a rate limit, an invalid answer all look alike otherwise); never the person's text.
    console.error("[flow draft] model call failed:", err instanceof Error ? `${err.name}: ${err.message.slice(0, 300)}` : "unknown");
    const why = describeAnthropicError(err);
    if (why.billing && (await isAgencyAdmin(allowed.userId))) return { ok: false, error: "Se acabó el saldo de Anthropic, la IA de la plataforma. Recarga en console.anthropic.com → Settings → Billing y vuelve a intentarlo." };
    return { ok: false, error: "No pude armar el flujo ahora. Intenta de nuevo en un momento." };
  }
  await recordRateLimitEvent(limitKey);
  if (!draft) return { ok: false, error: "No pude entender cómo armarlo. Descríbelo con otras palabras." };

  const built = draftToFlow(draft);
  if (!built.ok) return { ok: false, error: draft.unsupported?.trim() ? built.error : "No me salió un flujo válido con esa descripción. Prueba con más detalle o elige uno de los listos." };
  // Nothing is saved here: the draft opens in the editor and only exists once the person presses Guardar.
  return { ok: true, name: cleanName(built.name) || "Flujo nuevo", triggers: built.triggers, flow: await autoFillFlow(businessId, built.flow), summary: built.summary };
}

/**
 * Applies the changes the assistant proposed to an existing flow and saves it.
 * A flow that is on stays on only if it is still complete. Chats waiting at a
 * step that was removed stop (they go back to the AI agent).
 */
export async function applyFlowEdit(businessId: string, automationId: string, rawOps: unknown): Promise<Result<{ message: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const ops = z.array(FlowOpSchema).min(1).max(12).safeParse(rawOps);
  if (!ops.success) return { ok: false, error: "Los cambios no tienen el formato correcto." };
  const automation = await prisma.automation.findFirst({ where: { id: automationId, businessId } });
  if (!automation) return { ok: false, error: "Este flujo ya no existe." };
  const flow = checkFlow(automation.definition);
  const triggers = checkTriggers(automation.triggers);
  if (!flow.ok || !triggers.ok) return { ok: false, error: "El flujo está incompleto: termínalo en el editor antes de cambiarlo." };

  const result = applyFlowOps({ name: automation.name, triggers: triggers.triggers, flow: flow.flow }, ops.data);
  if (!result.ok) return { ok: false, error: result.error };
  const problems = await flowProblems(businessId, automationId, result.triggers, result.flow);
  const stillOn = automation.enabled && problems.length === 0;
  await prisma.automation.update({
    where: { id: automationId },
    data: { name: cleanName(result.name) || automation.name, triggers: result.triggers as unknown as Prisma.InputJsonValue, definition: result.flow as unknown as Prisma.InputJsonValue, enabled: stillOn },
  });
  let closed = 0;
  if (result.removedStepIds.length > 0) {
    const stopped = await prisma.automationRun.updateMany({
      where: { automationId, status: { in: ["WAITING_REPLY", "WAITING_TIME"] }, stepId: { in: result.removedStepIds } },
      data: { status: "STOPPED", lastError: "Se quitó el paso donde esperaba.", finishedAt: new Date() },
    });
    closed = stopped.count;
  }
  revalidatePath(path(businessId));
  const notes = [
    `${result.changes.length === 1 ? "Se hizo 1 cambio" : `Se hicieron ${result.changes.length} cambios`} al flujo «${result.name}».`,
    automation.enabled && !stillOn ? `Se apagó porque quedó incompleto: ${problems[0] ?? "revisa los pasos"}.` : null,
    closed > 0 ? `${closed} ${closed === 1 ? "chat que esperaba" : "chats que esperaban"} en un paso quitado volvió a la IA.` : null,
  ].filter(Boolean);
  return { ok: true, message: notes.join(" ") };
}

/** Saves a flow the assistant described as a draft: switched off, to be reviewed and turned on by the person. */
export async function createFlowFromDraft(businessId: string, raw: unknown): Promise<Result<{ id: string; name: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const parsed = DraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "El flujo no tiene el formato correcto." };
  const built = draftToFlow(parsed.data);
  if (!built.ok) return { ok: false, error: built.error };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const filledFlow = await autoFillFlow(businessId, built.flow);
  const created = await prisma.automation.create({
    data: { businessId, name: cleanName(built.name) || "Flujo nuevo", enabled: false, triggers: built.triggers as unknown as Prisma.InputJsonValue, definition: filledFlow as unknown as Prisma.InputJsonValue },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id, name: built.name };
}

const TESTS_PER_HOUR = 10;

/** Sends the flow, for real, to one phone number so the person can live it (see startTestRun). */
export async function testFlowOnPhone(businessId: string, automationId: string, phone: string): Promise<Result<{ sent: number; waitingReply: boolean }>> {
  const allowed = await guard(businessId, { active: true });
  if (!allowed.ok) return allowed;
  const number = normalizePhone(String(phone ?? ""));
  if (!number) return { ok: false, error: "Escribe un número de WhatsApp válido, con el código del país si no es de Colombia." };
  const limitKey = `flow-test:${businessId}`;
  if (await isRateLimited(limitKey, TESTS_PER_HOUR, 60 * 60 * 1000)) return { ok: false, error: `Llegaste al límite de ${TESTS_PER_HOUR} pruebas por hora. Inténtalo más tarde.` };
  await recordRateLimitEvent(limitKey);
  try {
    const res = await startTestRun({ businessId, automationId, phone: number });
    revalidatePath(path(businessId));
    return res;
  } catch (err) {
    console.error("[flow test] failed:", err instanceof Error ? err.message.slice(0, 200) : "unknown");
    return { ok: false, error: "No se pudo enviar la prueba. Inténtalo de nuevo." };
  }
}

const FILLS_PER_DAY = 20;

/** What to tell the person when the data could not be read: nothing written, or the AI itself is down (the agency sees the real cause). */
async function aiProblemMessage(r: { reason: "no_data" } | { reason: "ai_failed"; billing: boolean }, userId: string): Promise<string> {
  if (r.reason === "no_data") return "No encontré datos de tu negocio para usar. Escribe tus precios, horario y dirección en las instrucciones de tu agente, en el catálogo o en la agenda, y vuelve a intentarlo.";
  if (r.billing && (await isAgencyAdmin(userId))) return "Se acabó el saldo de Anthropic, la IA de la plataforma. Recarga en console.anthropic.com → Settings → Billing y vuelve a intentarlo. Mientras tanto la IA no puede responder a tus clientes.";
  return "La IA no está disponible en este momento. Inténtalo de nuevo en unos minutos.";
}

/** The editor's «Rellenar con los datos de mi negocio»: fills the holes of the flow on screen (saved or not); the person reviews and saves. */
export async function fillFlowWithBusinessData(businessId: string, rawFlow: unknown): Promise<Result<{ flow: Flow; filled: number; left: number }>> {
  const allowed = await guard(businessId, { active: true });
  if (!allowed.ok) return allowed;
  const checked = checkFlow(rawFlow);
  if (!checked.ok) return { ok: false, error: "Completa los pasos marcados con el triángulo de aviso y vuelve a intentarlo." };
  if (!hasHoles(checked.flow)) return { ok: false, error: "Este flujo ya no tiene textos «(escribe aquí …)» por llenar." };
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { planTier: true } });
  if (!(await isAgencyAdmin(allowed.userId)) && (await assistantBudgetState(businessId, business.planTier)).exceeded) return { ok: false, error: ASSISTANT_BUDGET_MESSAGE };
  const limitKey = `flow-fill:${businessId}`;
  if (await isRateLimited(limitKey, FILLS_PER_DAY, DAY_MS)) return { ok: false, error: "Llegaste al límite de hoy. Inténtalo mañana o escribe los datos a mano." };
  await recordRateLimitEvent(limitKey);
  const loaded = await loadBusinessFacts(businessId);
  if (!loaded.ok) return { ok: false, error: await aiProblemMessage(loaded, allowed.userId) };
  // The flow as sent (with its positions on the canvas), already checked above.
  const result = fillFlowHoles(rawFlow as Flow, loaded.facts);
  return { ok: true, flow: result.flow, filled: result.filled, left: result.left };
}

/** The first Guardar of a flow that was opened but not yet saved (from the library or built by the AI): this is what creates it, switched off. */
export async function createAutomationFromEditor(businessId: string, input: { name: string; triggers: unknown; definition: unknown }): Promise<Result<{ id: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "Ponle un nombre al flujo." };
  const triggers = checkTriggers(input.triggers);
  if (!triggers.ok) return { ok: false, error: `Revisa los disparadores: ${triggers.errors[0]}` };
  if (!looksLikeFlow(input.definition)) return { ok: false, error: "El flujo no tiene el formato correcto." };
  if (Object.keys(input.definition.steps).length > MAX_STEPS) return { ok: false, error: `Un flujo puede tener hasta ${MAX_STEPS} pasos.` };
  if (JSON.stringify(input.definition).length > MAX_DEFINITION_BYTES) return { ok: false, error: "El flujo es demasiado grande." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const created = await prisma.automation.create({
    data: { businessId, name, enabled: false, triggers: triggers.triggers as unknown as Prisma.InputJsonValue, definition: input.definition as unknown as Prisma.InputJsonValue },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id };
}
