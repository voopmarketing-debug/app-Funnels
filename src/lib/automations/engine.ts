import { after } from "next/server";
import type { Automation, AutomationRun, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isSubscriptionActive } from "@/lib/subscription";
import { contactLabel } from "@/lib/contactDisplay";
import { checkFlow, checkTriggers, type Flow } from "./flow";
import { resumeAfterPause, resumeAfterReply, startFlow, type Reply, type RunOutcome, type Vars } from "./interpreter";
import { WINDOW_CLOSED_ERROR, createFlowIo, type IoState } from "./io";
import { matchesChoice, matchesTrigger, type FlowEvent } from "./text";

// Starts flows when something happens, saves where each conversation is in its
// flow, and picks it up again when the customer answers or a pause ends. All
// the step logic lives in interpreter.ts; this file is the bookkeeping.

const ACTIVE = ["RUNNING", "WAITING_REPLY", "WAITING_TIME"];
/** A flow waiting for an answer gives the chat back to the AI after this long (the WhatsApp window anyway). */
export const WAIT_REPLY_TTL_MS = 24 * 60 * 60 * 1000;
/** A run still "RUNNING" after this long died with its function: it is closed instead of blocking the chat. */
const STUCK_RUNNING_MS = 5 * 60 * 1000;
/** A flow can hand the chat to another, which can hand it on: never more than this deep. */
const MAX_HANDOFF_DEPTH = 3;

type BusinessLite = { id: string; name: string; wabaPhoneNumberId: string | null; wabaAccessToken: string | null; subscriptionEndsAt: Date | null };

const businessSelect = { id: true, name: true, wabaPhoneNumberId: true, wabaAccessToken: true, subscriptionEndsAt: true } as const;

async function loadBusiness(businessId: string): Promise<BusinessLite | null> {
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: businessSelect });
  // No WhatsApp or an expired subscription: nothing is sent, so no flow runs.
  if (!business?.wabaAccessToken || !isSubscriptionActive(business.subscriptionEndsAt)) return null;
  return business;
}

const isTerminal = (o: RunOutcome) => o.status === "DONE" || o.status === "STOPPED" || o.status === "FAILED";

/** Saves what happened, counts it, warns the team of a failure and hands over to the next flow if asked. */
async function persist(
  run: { id: string; automationId: string; businessId: string; conversationId: string },
  automation: { name: string },
  business: BusinessLite,
  outcome: RunOutcome,
  state: IoState,
  depth: number,
): Promise<void> {
  const terminal = isTerminal(outcome);
  // For the flow's Resultados page: the steps this execution went through. Never blocks the flow.
  if (outcome.executed.length > 0) {
    await prisma.automationEvent
      .createMany({ data: [...new Set(outcome.executed)].map((stepId) => ({ automationId: run.automationId, runId: run.id, conversationId: run.conversationId, kind: "step", stepId })) })
      .catch((err) => console.warn("[flows] step events skipped:", err instanceof Error ? err.message : err));
  }
  await prisma.automationRun.update({
    where: { id: run.id },
    data: {
      status: outcome.status,
      vars: outcome.vars as Prisma.InputJsonValue,
      stepId: "stepId" in outcome ? outcome.stepId : null,
      resumeAt: outcome.status === "WAITING_TIME" ? outcome.resumeAt : null,
      lastError: outcome.status === "FAILED" ? outcome.error : null,
      finishedAt: terminal ? new Date() : null,
    },
  });
  if (outcome.status === "DONE") await prisma.automation.update({ where: { id: run.automationId }, data: { completed: { increment: 1 } } });
  if (outcome.status === "FAILED") {
    const conversation = await prisma.conversation.findUnique({ where: { id: run.conversationId }, select: { customerName: true, customerPhone: true } });
    const label = conversation ? contactLabel(conversation.customerName, conversation.customerPhone) : "un cliente";
    await prisma.notification.create({
      data: {
        businessId: run.businessId,
        conversationId: run.conversationId,
        type: "AUTOMATION_FAILED",
        message: `⚠ El flujo «${automation.name}» se detuvo con ${label}: ${outcome.error} La IA sigue atendiendo la conversación.`,
      },
    });
  }
  if (terminal && state.pendingStart && depth < MAX_HANDOFF_DEPTH) {
    const next = await prisma.automation.findFirst({ where: { id: state.pendingStart, businessId: run.businessId } });
    if (next) await launch(next, business, run.conversationId, "", depth + 1);
  }
}

type Launched = { outcome: RunOutcome; state: IoState };

/** How long a menu or buttons the flow sent keep working after the flow itself ended. */
const MENU_REOPEN_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * The customer tapped an option of a menu (or buttons) a flow sent earlier, but
 * that flow already ended (they took another option first, or came back later).
 * WhatsApp keeps the menu on screen, so the tap still follows its own branch
 * instead of falling to the AI. Null when no recent flow of this chat has that option.
 */
async function reopenMenu(business: BusinessLite, conversationId: string, reply: Reply & { replyId: string }): Promise<Launched | null> {
  const runs = await prisma.automationRun.findMany({
    where: { conversationId, startedAt: { gte: new Date(Date.now() - MENU_REOPEN_MS) }, automation: { background: false } },
    orderBy: { startedAt: "desc" },
    take: 5,
    include: { automation: true },
  });
  for (const run of runs) {
    const checked = checkFlow(run.automation.definition);
    if (!checked.ok) continue;
    const step = Object.values(checked.flow.steps).find(
      (s) => (s.type === "message" && s.buttons?.some((b) => b.id === reply.replyId)) || (s.type === "list" && s.rows.some((r) => r.id === reply.replyId)),
    );
    if (!step) continue;
    const reopened = await prisma.automationRun.create({
      data: { businessId: business.id, automationId: run.automationId, conversationId, status: "RUNNING", stepId: step.id },
    });
    // A tap on an old menu starts a new pass through the flow: it counts as one, like any other.
    await prisma.automation.update({ where: { id: run.automationId }, data: { launches: { increment: 1 } } });
    await recordChoice(reopened, checked.flow, step.id, reply);
    let resumed: Launched;
    try {
      const { io, state } = await createFlowIo({ business, conversationId, automationId: run.automationId, customerText: reply.text, runStartedAt: reopened.startedAt });
      resumed = { outcome: await resumeAfterReply(checked.flow, step.id, reply, {}, io), state };
    } catch (err) {
      resumed = { outcome: { status: "FAILED", stepId: step.id, error: err instanceof Error ? err.message.slice(0, 300) : String(err), vars: {}, executed: [] }, state: { sent: 0, pendingStart: null } };
    }
    await persist(reopened, run.automation, business, resumed.outcome, resumed.state, 0);
    return resumed;
  }
  return null;
}

/** Starts `automation` for a conversation, unless the chat is already inside a flow. */
async function launch(automation: Automation, business: BusinessLite, conversationId: string, customerText: string, depth = 0): Promise<Launched | null> {
  const checked = checkFlow(automation.definition);
  if (!checked.ok) {
    console.error(`[flows] «${automation.name}» has an invalid definition: ${checked.errors[0]}`);
    return null;
  }
  if (automation.background) {
    // A recipe waits in the background: it never blocks other flows, and entering again restarts it.
    await prisma.automationRun.updateMany({
      where: { conversationId, automationId: automation.id, status: { in: ["WAITING_TIME", "RUNNING"] } },
      data: { status: "STOPPED", lastError: "Volvió a empezar.", finishedAt: new Date() },
    });
  } else {
    const busy = await prisma.automationRun.findFirst({ where: { conversationId, status: { in: ACTIVE }, automation: { background: false } }, select: { id: true } });
    if (busy) return null;
  }

  const run = await prisma.automationRun.create({
    data: { businessId: business.id, automationId: automation.id, conversationId, status: "RUNNING", stepId: checked.flow.start },
  });
  await prisma.automation.update({ where: { id: automation.id }, data: { launches: { increment: 1 } } });

  let launched: Launched;
  try {
    const { io, state } = await createFlowIo({ business, conversationId, automationId: automation.id, customerText });
    launched = { outcome: await startFlow(checked.flow, io), state };
  } catch (err) {
    launched = { outcome: { status: "FAILED", stepId: null, error: err instanceof Error ? err.message.slice(0, 300) : String(err), vars: {}, executed: [] }, state: { sent: 0, pendingStart: null } };
  }
  await persist(run, automation, business, launched.outcome, launched.state, depth);
  return launched;
}

/** Notes which option of a menu (or button) the customer tapped, for the flow's Resultados page. */
async function recordChoice(run: { id: string; automationId: string; conversationId: string }, flow: Flow, stepId: string, reply: Reply): Promise<void> {
  const step = flow.steps[stepId];
  const options = step?.type === "message" ? (step.buttons ?? []) : step?.type === "list" ? step.rows : [];
  const chosen = options.find((o) => matchesChoice(o, reply));
  if (!chosen) return;
  await prisma.automationEvent
    .create({ data: { automationId: run.automationId, runId: run.id, conversationId: run.conversationId, kind: "choice", stepId, label: chosen.title } })
    .catch((err) => console.warn("[flows] choice event skipped:", err instanceof Error ? err.message : err));
}

/** True when the AI should stay quiet because the flow already answered (or is waiting for the answer). */
function flowAnswered({ outcome, state }: Launched): boolean {
  if (outcome.status === "FAILED") return false;
  return state.sent > 0 || outcome.status === "WAITING_REPLY" || outcome.status === "WAITING_TIME";
}

/** "Any message" starts a flow at most once per chat in this long, or it would answer every message. */
const ANY_MESSAGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** The first enabled flow of the business that one of the events starts, for this chat (its embudo and stage decide «para quién»). */
async function findMatching(businessId: string, events: FlowEvent[], conversationId: string): Promise<Automation | null> {
  const automations = await prisma.automation.findMany({ where: { businessId, enabled: true }, orderBy: { createdAt: "asc" } });
  const where = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { stageId: true, stage: { select: { pipelineId: true } } } });
  for (const automation of automations) {
    const triggers = checkTriggers(automation.triggers);
    if (!triggers.ok) continue;
    for (const t of triggers.triggers) {
      if (!events.some((e) => matchesTrigger(t, e))) continue;
      const audience = t.type === "stage_changed" ? undefined : t.audience;
      if (audience?.pipelineId && audience.pipelineId !== where?.stage.pipelineId) continue;
      if (audience?.stageId && audience.stageId !== where?.stageId) continue;
      if (t.type === "any_message" && (await prisma.automationRun.findFirst({ where: { automationId: automation.id, conversationId, startedAt: { gte: new Date(Date.now() - ANY_MESSAGE_COOLDOWN_MS) } }, select: { id: true } }))) continue;
      return automation;
    }
  }
  return null;
}

/**
 * A customer message arrived. If the chat is waiting for an answer inside a
 * flow, the answer goes to the flow; otherwise a flow whose trigger matches
 * starts. `handled` tells the AI agent to stay quiet for this message.
 */
export async function handleInboundForFlows(args: {
  businessId: string;
  conversationId: string;
  text: string;
  replyId?: string;
  isNewConversation: boolean;
}): Promise<{ handled: boolean }> {
  const business = await loadBusiness(args.businessId);
  if (!business) return { handled: false };

  const active = await prisma.automationRun.findFirst({
    where: { conversationId: args.conversationId, status: { in: ACTIVE }, automation: { background: false } },
    orderBy: { startedAt: "desc" },
    include: { automation: true },
  });

  if (active?.status === "WAITING_REPLY") {
    if (Date.now() - active.updatedAt.getTime() < WAIT_REPLY_TTL_MS) {
      const launched = await resumeRun(active, business, { text: args.text, replyId: args.replyId });
      return { handled: launched != null && flowAnswered(launched) };
    }
    // Nobody answered for a day: the flow gives the chat back and this message is treated as a new one.
    await prisma.automationRun.update({ where: { id: active.id }, data: { status: "STOPPED", lastError: "El cliente no respondió.", finishedAt: new Date() } });
  } else if (active) {
    // Running, or paused until a set time: the AI keeps answering meanwhile, and no second flow starts.
    return { handled: false };
  }

  const conversation = await prisma.conversation.findUnique({ where: { id: args.conversationId }, select: { aiPaused: true, messagesPausedAt: true } });
  // A person took over this chat, or its messages are paused: nothing starts on its own.
  if (!conversation || conversation.aiPaused || conversation.messagesPausedAt) return { handled: false };

  // A tap on a menu option from a flow that already ended still follows that option.
  if (args.replyId) {
    const reopened = await reopenMenu(business, args.conversationId, { text: args.text, replyId: args.replyId });
    if (reopened) return { handled: flowAnswered(reopened) };
  }

  const events: FlowEvent[] = [{ type: "message", text: args.text }, ...(args.isNewConversation ? [{ type: "new_conversation" } as const] : [])];
  const automation = await findMatching(business.id, events, args.conversationId);
  if (!automation) return { handled: false };
  const launched = await launch(automation, business, args.conversationId, args.text);
  return { handled: launched != null && flowAnswered(launched) };
}

/** Something other than a message happened (stage changed, tag added, appointment booked). */
export async function fireFlowEvent(args: { businessId: string; conversationId: string; event: FlowEvent }): Promise<{ started: boolean }> {
  const business = await loadBusiness(args.businessId);
  if (!business) return { started: false };
  const conversation = await prisma.conversation.findUnique({ where: { id: args.conversationId }, select: { aiPaused: true, messagesPausedAt: true } });
  if (!conversation || conversation.aiPaused || conversation.messagesPausedAt) return { started: false };
  const automation = await findMatching(business.id, [args.event], args.conversationId);
  if (!automation) return { started: false };
  const last = await lastCustomerText(args.conversationId);
  return { started: (await launch(automation, business, args.conversationId, last)) != null };
}

/**
 * Fires an event without making the caller wait or fail: whatever the person
 * did (move a card, book an appointment) is already done, and a flow that can't
 * start is only logged. Runs after the response when there is a request to hang
 * it on, right away otherwise.
 */
export function fireFlowEventInBackground(args: { businessId: string; conversationId: string; event: FlowEvent }): void {
  const run = () =>
    fireFlowEvent(args).catch((err) => {
      console.error("[flows] event failed:", err instanceof Error ? err.message : err);
    });
  try {
    after(run);
  } catch {
    void run();
  }
}

async function lastCustomerText(conversationId: string): Promise<string> {
  const last = await prisma.message.findFirst({ where: { conversationId, role: "CUSTOMER" }, orderBy: { createdAt: "desc" }, select: { content: true } });
  return last?.content ?? "";
}

type RunWithAutomation = AutomationRun & { automation: Automation };

/** Takes a run out of its wait. False when someone else already did (the webhook was delivered twice). */
async function claim(run: AutomationRun): Promise<boolean> {
  const claimed = await prisma.automationRun.updateMany({ where: { id: run.id, status: run.status }, data: { status: "RUNNING" } });
  return claimed.count > 0;
}

async function resumeRun(run: RunWithAutomation, business: BusinessLite, reply: Reply): Promise<Launched | null> {
  const checked = checkFlow(run.automation.definition);
  if (!run.stepId || !checked.ok) {
    await prisma.automationRun.update({ where: { id: run.id }, data: { status: "FAILED", lastError: "El flujo ya no es válido.", finishedAt: new Date() } });
    return null;
  }
  if (!(await claim(run))) return null;
  await recordChoice(run, checked.flow, run.stepId, reply);
  let resumed: Launched;
  try {
    const { io, state } = await createFlowIo({ business, conversationId: run.conversationId, automationId: run.automationId, customerText: reply.text, runStartedAt: run.startedAt });
    resumed = { outcome: await resumeAfterReply(checked.flow, run.stepId, reply, (run.vars ?? {}) as Vars, io), state };
  } catch (err) {
    resumed = { outcome: { status: "FAILED", stepId: run.stepId, error: err instanceof Error ? err.message.slice(0, 300) : String(err), vars: (run.vars ?? {}) as Vars, executed: [] }, state: { sent: 0, pendingStart: null } };
  }
  await persist(run, run.automation, business, resumed.outcome, resumed.state, 0);
  return resumed;
}

async function resumePause(run: RunWithAutomation): Promise<void> {
  const business = await loadBusiness(run.businessId);
  if (!business) {
    // Subscription over or WhatsApp disconnected while it waited: it ends instead of sending later.
    await prisma.automationRun.updateMany({ where: { id: run.id, status: "WAITING_TIME" }, data: { status: "STOPPED", lastError: "El negocio ya no puede enviar mensajes.", finishedAt: new Date() } });
    return;
  }
  const checked = checkFlow(run.automation.definition);
  if (!run.stepId || !checked.ok) {
    await prisma.automationRun.update({ where: { id: run.id }, data: { status: "FAILED", lastError: "El flujo ya no es válido.", finishedAt: new Date() } });
    return;
  }
  // The contact's messages were paused while the flow waited: it ends instead of sending later.
  const target = await prisma.conversation.findUnique({ where: { id: run.conversationId }, select: { messagesPausedAt: true } });
  if (!target || target.messagesPausedAt) {
    await prisma.automationRun.updateMany({ where: { id: run.id, status: "WAITING_TIME" }, data: { status: "STOPPED", lastError: "Los mensajes de este contacto están pausados.", finishedAt: new Date() } });
    return;
  }
  if (!(await claim(run))) return;
  let resumed: Launched;
  try {
    const { io, state } = await createFlowIo({ business, conversationId: run.conversationId, automationId: run.automationId, customerText: await lastCustomerText(run.conversationId), runStartedAt: run.startedAt });
    resumed = { outcome: await resumeAfterPause(checked.flow, run.stepId, (run.vars ?? {}) as Vars, io), state };
  } catch (err) {
    resumed = { outcome: { status: "FAILED", stepId: run.stepId, error: err instanceof Error ? err.message.slice(0, 300) : String(err), vars: (run.vars ?? {}) as Vars, executed: [] }, state: { sent: 0, pendingStart: null } };
  }
  await persist(run, run.automation, business, resumed.outcome, resumed.state, 0);
}

export type DueResult = { resumed: number; closedStuck: number; closedSilent: number };

/** Continues every pause that ran out and tidies runs that can no longer move. Called by the scheduler. */
export async function runDueAutomations(opts: { limit?: number } = {}): Promise<DueResult> {
  const now = new Date();
  const stuck = await prisma.automationRun.updateMany({
    where: { status: "RUNNING", updatedAt: { lt: new Date(now.getTime() - STUCK_RUNNING_MS) } },
    data: { status: "FAILED", lastError: "Se interrumpió a la mitad.", finishedAt: now },
  });
  const silent = await prisma.automationRun.updateMany({
    where: { status: "WAITING_REPLY", updatedAt: { lt: new Date(now.getTime() - WAIT_REPLY_TTL_MS) } },
    data: { status: "STOPPED", lastError: "El cliente no respondió.", finishedAt: now },
  });
  const due = await prisma.automationRun.findMany({
    where: { status: "WAITING_TIME", resumeAt: { lte: now } },
    include: { automation: true },
    orderBy: { resumeAt: "asc" },
    take: opts.limit ?? 25,
  });
  let resumed = 0;
  for (const run of due) {
    try {
      await resumePause(run);
      resumed += 1;
    } catch (err) {
      console.error("[flows] resuming a pause failed:", err instanceof Error ? err.message : err);
    }
  }
  return { resumed, closedStuck: stuck.count, closedSilent: silent.count };
}

let lastOpportunisticRun = 0;

/** Same as runDueAutomations, but at most once a minute per server: for webhook deliveries, which already arrive often. */
export async function maybeRunDueAutomations(): Promise<void> {
  if (Date.now() - lastOpportunisticRun < 60_000) return;
  lastOpportunisticRun = Date.now();
  await runDueAutomations({ limit: 10 });
}


export type TestRunResult = { ok: true; sent: number; waitingReply: boolean } | { ok: false; error: string };

/**
 * "Probar de verdad": runs a flow for real against one phone number, from its
 * first step, whether the flow is switched on or not. Whatever that number
 * answers goes on through the normal path (a waiting flow picks the answer up),
 * so the person lives exactly what a customer would. The chat it creates is a
 * normal contact named "Prueba" that the person can delete.
 */
export async function startTestRun(args: { businessId: string; automationId: string; phone: string }): Promise<TestRunResult> {
  const business = await loadBusiness(args.businessId);
  if (!business) return { ok: false, error: "Conecta tu WhatsApp y mantén la cuenta al día para poder probar." };
  const automation = await prisma.automation.findFirst({ where: { id: args.automationId, businessId: args.businessId } });
  if (!automation) return { ok: false, error: "Ese flujo ya no existe." };
  if (automation.background) return { ok: false, error: "Este flujo espera por tiempo (recordatorios y seguimientos). Pruébalo con «Empezar la prueba» de arriba, que deja pasar el tiempo sin enviar nada." };

  const firstStage = await prisma.pipelineStage.findFirst({ where: { businessId: business.id, pipeline: { isDefault: true } }, orderBy: { position: "asc" } });
  if (!firstStage) return { ok: false, error: "Este negocio no tiene un embudo configurado." };
  const conversation = await prisma.conversation.upsert({
    where: { businessId_customerPhone: { businessId: business.id, customerPhone: args.phone } },
    update: {},
    create: { businessId: business.id, customerPhone: args.phone, customerName: "Prueba", stageId: firstStage.id },
  });
  // A new test starts clean: whatever this chat was in the middle of stops.
  await prisma.automationRun.updateMany({
    where: { conversationId: conversation.id, status: { in: ACTIVE }, automation: { background: false } },
    data: { status: "STOPPED", lastError: "Empezó una prueba.", finishedAt: new Date() },
  });

  const launched = await launch(automation, business, conversation.id, "Hola");
  if (!launched) return { ok: false, error: "El flujo está incompleto: revisa los pasos marcados con el triángulo de aviso." };
  if (launched.outcome.status === "FAILED") {
    const error = launched.outcome.error;
    if (error.includes("24 horas") || error === WINDOW_CLOSED_ERROR) {
      return { ok: false, error: "Ese número no le ha escrito a tu WhatsApp del negocio en las últimas 24 horas, y WhatsApp solo deja escribirle antes con una plantilla. Desde ese teléfono escribe «hola» a tu WhatsApp del negocio y vuelve a pulsar «Enviarme la prueba»." };
    }
    return { ok: false, error: `El flujo se detuvo: ${error}` };
  }
  return { ok: true, sent: launched.state.sent, waitingReply: launched.outcome.status === "WAITING_REPLY" };
}
