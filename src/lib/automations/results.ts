import { prisma } from "@/lib/prisma";
import { contactLabel } from "@/lib/contactDisplay";
import { checkFlow } from "./flow";
import { stepTitle } from "./flowEdit";
import { stepNumbers } from "./flowLayout";

// What a flow has produced, for its Resultados page: how many entered, what
// reached whom, which steps people got to, which option they tapped and who
// opened each link. Everything is read from the runs, the events the engine
// writes and the flow's own messages.

export type Person = { id: string; name: string };

export type FlowResults = {
  name: string;
  enabled: boolean;
  /** Passes through the flow, and the different chats behind them. */
  launches: number;
  contacts: number;
  completed: number;
  running: number;
  failed: number;
  stopped: number;
  sent: number;
  delivered: number;
  read: number;
  messagesFailed: number;
  /** Chats that wrote after the flow started with them. */
  replied: number;
  steps: { id: string; number: number; title: string; reached: number }[];
  /** Menus and buttons: each option with how many tapped it and who. */
  menus: { stepId: string; title: string; options: { label: string; count: number; people: Person[]; extra: number }[] }[];
  links: { url: string; count: number; people: Person[]; extra: number }[];
};

const SHOWN = 8;

export async function getFlowResults(businessId: string, automationId: string): Promise<FlowResults | null> {
  const automation = await prisma.automation.findFirst({ where: { id: automationId, businessId } });
  if (!automation) return null;

  const [runStatus, contactRows, msgStatus, repliedRows, stepRows, choiceRows, clickRows] = await Promise.all([
    prisma.automationRun.groupBy({ by: ["status"], where: { automationId }, _count: { _all: true } }),
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(DISTINCT "conversationId") AS n FROM "AutomationRun" WHERE "automationId" = ${automationId}`,
    prisma.message.groupBy({ by: ["deliveryStatus"], where: { automationId }, _count: { _all: true } }),
    prisma.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(DISTINCT m."conversationId") AS n
      FROM "Message" m
      JOIN "AutomationRun" r ON r."conversationId" = m."conversationId" AND r."automationId" = ${automationId}
      WHERE m."role" = 'CUSTOMER' AND m."createdAt" > r."startedAt"`,
    prisma.$queryRaw<{ stepId: string; n: bigint }[]>`
      SELECT "stepId", COUNT(DISTINCT "conversationId") AS n FROM "AutomationEvent"
      WHERE "automationId" = ${automationId} AND "kind" = 'step' GROUP BY "stepId"`,
    prisma.automationEvent.findMany({ where: { automationId, kind: "choice" }, select: { stepId: true, label: true, conversationId: true }, orderBy: { createdAt: "desc" }, take: 5000 }),
    prisma.automationEvent.findMany({ where: { automationId, kind: "click" }, select: { label: true, conversationId: true }, orderBy: { createdAt: "desc" }, take: 5000 }),
  ]);

  const runs = (status: string[]) => runStatus.filter((r) => status.includes(r.status)).reduce((s, r) => s + r._count._all, 0);
  const msgs = (statuses: (string | null)[]) => msgStatus.filter((m) => statuses.includes(m.deliveryStatus)).reduce((s, m) => s + m._count._all, 0);
  const sent = msgStatus.reduce((s, m) => s + m._count._all, 0);

  // Names of the chats that appear in a list, in one query.
  const ids = new Set<string>();
  for (const c of choiceRows) if (ids.size < 400) ids.add(c.conversationId);
  for (const c of clickRows) if (ids.size < 800) ids.add(c.conversationId);
  const conversations = ids.size ? await prisma.conversation.findMany({ where: { businessId, id: { in: [...ids] } }, select: { id: true, customerName: true, customerPhone: true } }) : [];
  const nameOf = new Map(conversations.map((c) => [c.id, contactLabel(c.customerName, c.customerPhone)]));
  const person = (id: string): Person => ({ id, name: nameOf.get(id) ?? "Contacto" });

  /** Distinct people per label, newest first. */
  const group = <T extends { conversationId: string }>(rows: T[], keyOf: (r: T) => string) => {
    const map = new Map<string, string[]>();
    for (const r of rows) {
      const k = keyOf(r);
      const list = map.get(k) ?? [];
      if (!list.includes(r.conversationId)) list.push(r.conversationId);
      map.set(k, list);
    }
    return map;
  };

  const checked = checkFlow(automation.definition);
  const flow = checked.ok ? checked.flow : null;
  const numbers = flow ? stepNumbers(flow) : {};
  const reached = new Map(stepRows.map((r) => [r.stepId, Number(r.n)]));
  const steps = flow
    ? Object.values(flow.steps)
        .map((s) => ({ id: s.id, number: numbers[s.id] ?? 999, title: stepTitle(s), reached: reached.get(s.id) ?? 0 }))
        .sort((a, b) => a.number - b.number)
    : [];

  const menus: FlowResults["menus"] = [];
  if (flow) {
    const byStep = new Map<string, typeof choiceRows>();
    for (const c of choiceRows) if (c.stepId) byStep.set(c.stepId, [...(byStep.get(c.stepId) ?? []), c]);
    for (const [stepId, rows] of byStep) {
      const step = flow.steps[stepId];
      if (!step) continue;
      const grouped = group(rows, (r) => r.label ?? "");
      menus.push({
        stepId,
        title: stepTitle(step),
        options: [...grouped].map(([label, people]) => ({ label, count: people.length, people: people.slice(0, SHOWN).map(person), extra: Math.max(0, people.length - SHOWN) })).sort((a, b) => b.count - a.count),
      });
    }
    menus.sort((a, b) => (numbers[a.stepId] ?? 999) - (numbers[b.stepId] ?? 999));
  }

  const links = [...group(clickRows, (r) => r.label ?? "")]
    .map(([url, people]) => ({ url, count: people.length, people: people.slice(0, SHOWN).map(person), extra: Math.max(0, people.length - SHOWN) }))
    .sort((a, b) => b.count - a.count);

  return {
    name: automation.name,
    enabled: automation.enabled,
    launches: automation.launches,
    contacts: Number(contactRows[0]?.n ?? 0),
    completed: runs(["DONE"]),
    running: runs(["RUNNING", "WAITING_REPLY", "WAITING_TIME"]),
    failed: runs(["FAILED"]),
    stopped: runs(["STOPPED"]),
    sent,
    delivered: msgs(["delivered", "read"]),
    read: msgs(["read"]),
    messagesFailed: msgs(["failed"]),
    replied: Number(repliedRows[0]?.n ?? 0),
    steps,
    menus,
    links,
  };
}
