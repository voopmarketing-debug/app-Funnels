"use server";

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
import { libraryFlow } from "./flowLibrary";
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
    return { ok: false, error: err instanceof Error ? err.message : "No tienes permiso para hacer esto" };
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

/** Starts a flow from the ready-made library: a draft the person completes and switches on. */
export async function createFlowFromLibrary(businessId: string, key: string): Promise<Result<{ id: string }>> {
  const allowed = await guard(businessId);
  if (!allowed.ok) return allowed;
  const item = libraryFlow(key);
  if (!item) return { ok: false, error: "Ese flujo ya no está disponible." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const created = await prisma.automation.create({
    data: { businessId, name: item.title, enabled: false, triggers: item.triggers as unknown as Prisma.InputJsonValue, definition: item.flow as unknown as Prisma.InputJsonValue },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id };
}

const DRAFT_MODEL = "claude-sonnet-5";
const DRAFTS_PER_DAY = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "Descríbelo y lo armo": the model fills a small outline from the person's
 * words, which becomes a draft flow (switched off) to review in the editor.
 */
export async function draftFlowFromDescription(businessId: string, description: string): Promise<Result<{ id: string; summary: string }>> {
  const allowed = await guard(businessId, { active: true });
  if (!allowed.ok) return allowed;
  const text = String(description ?? "").trim().slice(0, 1200);
  if (text.length < 15) return { ok: false, error: "Cuéntame un poco más: qué debe pasar cuando el cliente escribe y qué quieres que responda." };
  if ((await prisma.automation.count({ where: { businessId } })) >= MAX_AUTOMATIONS) return { ok: false, error: `Llegaste al máximo de ${MAX_AUTOMATIONS} flujos. Borra alguno que ya no uses.` };
  const limitKey = `flow-draft:${businessId}`;
  if (await isRateLimited(limitKey, DRAFTS_PER_DAY, DAY_MS)) return { ok: false, error: `Llegaste al límite de ${DRAFTS_PER_DAY} flujos con IA por hoy. Puedes seguir con las automatizaciones listas o armar uno a mano.` };

  let draft;
  try {
    const res = await withAiUsage(businessId, "AUTOMATION", async () => {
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
    console.error("[flow draft] model call failed:", err instanceof Error ? err.name : "unknown");
    return { ok: false, error: "No pude armar el flujo ahora. Intenta de nuevo en un momento." };
  }
  await recordRateLimitEvent(limitKey);
  if (!draft) return { ok: false, error: "No pude entender cómo armarlo. Descríbelo con otras palabras." };

  const built = draftToFlow(draft);
  if (!built.ok) return { ok: false, error: "No me salió un flujo válido con esa descripción. Prueba con más detalle o elige uno de los listos." };
  const created = await prisma.automation.create({
    data: { businessId, name: cleanName(built.name) || "Flujo nuevo", enabled: false, triggers: built.triggers as unknown as Prisma.InputJsonValue, definition: built.flow as unknown as Prisma.InputJsonValue },
  });
  revalidatePath(path(businessId));
  return { ok: true, id: created.id, summary: built.summary };
}
