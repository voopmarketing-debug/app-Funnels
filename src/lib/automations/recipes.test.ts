import { describe, expect, it } from "vitest";
import { checkFlow, checkTriggers } from "./flow";
import { resumeAfterPause, startFlow, type FlowIo } from "./interpreter";
import { buildRecipe, recipeProblems, RecipeInputSchema, type RecipeInput } from "./recipes";
import { shiftIntoWindow, type LeadView } from "./text";

const msg = (templateId: string, amount: number, unit: "minutes" | "hours" | "days" = "days") => ({ templateId, body: `Cuerpo ${templateId}`, amount, unit });

function lead(over: Partial<LeadView> = {}): LeadView {
  return { name: "Ana", phone: "57300", email: null, tags: [], stageId: "st1", appointmentAt: null, lastText: "", businessName: "Clínica", agendaUrl: null, timeZone: "America/Bogota", hour: 10, ...over };
}
function io(l: LeadView, now: Date, log: string[]): FlowIo {
  const never = async () => {};
  return {
    lead: () => l,
    now: () => now,
    sendText: async (text, o) => void log.push(`tpl:${o.templateId}:${o.asTemplate ? "asTemplate" : ""}`),
    sendButtons: never,
    sendList: never,
    react: never,
    addNote: never,
    notifyTeam: never,
    classify: async () => null,
    applyAction: async (a) => void log.push(`action:${a.kind}`),
    http: never,
    roundRobin: never,
    startFlow: never,
  };
}

const follow: RecipeInput = { kind: "stage_sequence", name: "Seguimiento", stageId: "st1", messages: [msg("t1", 1), msg("t2", 2)], stopOnReply: true, quietHours: true, moveToStageId: "lost" };

describe("buildRecipe", () => {
  it("builds valid flows for both kinds", () => {
    for (const input of [follow, { kind: "appointment_sequence", name: "Cita", messages: [msg("a", 2, "hours"), msg("b", 1, "days")] } as RecipeInput]) {
      const built = buildRecipe(input);
      expect(checkFlow(built.definition).ok).toBe(true);
      expect(checkTriggers(built.triggers).ok).toBe(true);
    }
  });

  it("a follow-up starts with a wait, then checks the stage and the reply, and ends by moving the contact", () => {
    const { definition, triggers } = buildRecipe(follow);
    expect(triggers).toEqual([{ type: "stage_changed", stageId: "st1" }]);
    expect(definition.start).toBe("wait_0");
    const wait = definition.steps.wait_0;
    expect(wait).toMatchObject({ type: "pause", amount: 1, unit: "days", between: { from: 8, to: 18 }, next: "check_0" });
    expect(definition.steps.check_0).toMatchObject({ type: "condition", yes: "send_0", no: "end" });
    expect(definition.steps.send_1).toMatchObject({ type: "message", asTemplate: true, templateId: "t2", next: "move" });
  });

  it("each send also checks the exits: appointment booked and a tag", () => {
    const { definition } = buildRecipe({ ...follow, stopOnAppointment: true, stopTag: " Compró " });
    expect(definition.steps.check_0).toMatchObject({
      type: "condition",
      rules: [
        { field: "stage", op: "is", value: "st1" },
        { field: "replied", op: "no" },
        { field: "appointment", op: "missing" },
        { field: "tag", op: "has_not", value: "Compró" },
      ],
      no: "end",
    });
    expect(checkFlow(definition).ok).toBe(true);
    // Without them it checks only the stage and the reply, as before.
    expect((buildRecipe(follow).definition.steps.check_0 as { rules: unknown[] }).rules).toHaveLength(2);
  });

  it("a first message with no wait goes out straight away", () => {
    const built = buildRecipe({ ...follow, messages: [msg("t1", 0), msg("t2", 3)], moveToStageId: null });
    expect(built.definition.start).toBe("send_0");
    expect(built.definition.steps.send_0).toMatchObject({ next: "wait_1" });
    expect(built.definition.steps.send_1).not.toHaveProperty("next");
  });

  it("appointment reminders go from the farthest to the closest", () => {
    const built = buildRecipe({ kind: "appointment_sequence", name: "x", messages: [msg("near", 2, "hours"), msg("far", 1, "days")] });
    expect(built.definition.steps.send_0).toMatchObject({ templateId: "far" });
    expect(built.definition.steps.wait_0).toMatchObject({ anchor: "appointment", amount: 1, unit: "days" });
    expect(built.definition.steps.send_1).toMatchObject({ templateId: "near" });
  });
});

describe("recipeProblems and the schema", () => {
  it("rejects a later message with no wait, a wait over 30 days and equal reminders", () => {
    expect(recipeProblems({ ...follow, messages: [msg("a", 1), msg("b", 0)] })).not.toEqual([]);
    expect(recipeProblems({ ...follow, messages: [msg("a", 31)] })).not.toEqual([]);
    expect(recipeProblems({ kind: "appointment_sequence", name: "x", messages: [msg("a", 1), msg("b", 24, "hours")] })).not.toEqual([]);
    expect(recipeProblems(follow)).toEqual([]);
  });
  it("needs at least one message", () => {
    expect(RecipeInputSchema.safeParse({ ...follow, messages: [] }).success).toBe(false);
  });
});

describe("running a follow-up recipe", () => {
  const NOW = new Date("2026-12-01T15:00:00Z");
  it("waits, then sends only when the contact is still there and has not answered", async () => {
    const { definition } = buildRecipe({ ...follow, moveToStageId: null, messages: [msg("t1", 1)] });
    const flow = checkFlow(definition);
    if (!flow.ok) throw new Error("invalid");

    const started = await startFlow(flow.flow, io(lead(), NOW, []));
    expect(started.status).toBe("WAITING_TIME");

    const sent: string[] = [];
    const ok = await resumeAfterPause(flow.flow, "wait_0", {}, io(lead(), NOW, sent));
    expect(ok.status).toBe("DONE");
    expect(sent).toEqual(["tpl:t1:asTemplate"]);

    const none: string[] = [];
    const replied = await resumeAfterPause(flow.flow, "wait_0", {}, io(lead({ repliedSinceStart: true }), NOW, none));
    expect(replied.status).toBe("STOPPED");
    expect(none).toEqual([]);

    const moved = await resumeAfterPause(flow.flow, "wait_0", {}, io(lead({ stageId: "other" }), NOW, none));
    expect(moved.status).toBe("STOPPED");
    expect(none).toEqual([]);
  });
});

describe("running appointment reminders", () => {
  const appt = new Date("2026-12-05T20:00:00Z");
  const built = buildRecipe({ kind: "appointment_sequence", name: "x", messages: [msg("day", 1, "days"), msg("hrs", 2, "hours")] });
  const flow = checkFlow(built.definition);
  if (!flow.ok) throw new Error("invalid");

  it("sleeps until the reminder time and remembers the appointment", async () => {
    const r = await startFlow(flow.flow, io(lead({ appointmentAt: appt }), new Date("2026-12-01T12:00:00Z"), []));
    expect(r.status).toBe("WAITING_TIME");
    if (r.status !== "WAITING_TIME") return;
    expect(r.resumeAt.toISOString()).toBe("2026-12-04T20:00:00.000Z");
    expect(r.vars.appt).toBe(appt.toISOString());
  });

  it("skips a reminder whose moment has already passed and keeps the next one", async () => {
    // booked 5 hours ahead: the 1-day reminder is gone, the 2-hour one still applies
    const log: string[] = [];
    const r = await startFlow(flow.flow, io(lead({ appointmentAt: appt }), new Date("2026-12-05T15:00:00Z"), log));
    expect(r.status).toBe("WAITING_TIME");
    if (r.status !== "WAITING_TIME") return;
    expect(r.stepId).toBe("wait_1");
    expect(r.resumeAt.toISOString()).toBe("2026-12-05T18:00:00.000Z");
    expect(log).toEqual([]);
  });

  it("sends nothing when the appointment is closer than every reminder", async () => {
    const log: string[] = [];
    const r = await startFlow(flow.flow, io(lead({ appointmentAt: appt }), new Date("2026-12-05T19:00:00Z"), log));
    expect(r.status).toBe("DONE");
    expect(log).toEqual([]);
  });

  it("stops when the appointment was moved or has passed", async () => {
    const vars = { appt: appt.toISOString() };
    const log: string[] = [];
    expect((await resumeAfterPause(flow.flow, "wait_0", vars, io(lead({ appointmentAt: new Date("2026-12-06T20:00:00Z") }), new Date("2026-12-04T20:00:00Z"), log))).status).toBe("STOPPED");
    expect((await resumeAfterPause(flow.flow, "wait_0", vars, io(lead({ appointmentAt: null }), new Date("2026-12-04T20:00:00Z"), log))).status).toBe("STOPPED");
    expect((await resumeAfterPause(flow.flow, "wait_0", vars, io(lead({ appointmentAt: appt }), new Date("2026-12-05T20:30:00Z"), log))).status).toBe("STOPPED");
    expect(log).toEqual([]);
    expect((await resumeAfterPause(flow.flow, "wait_0", vars, io(lead({ appointmentAt: appt }), new Date("2026-12-04T20:00:00Z"), log))).status).toBe("WAITING_TIME");
  });
});

describe("shiftIntoWindow", () => {
  const zone = "America/Bogota"; // UTC-5, no daylight saving
  it("leaves a moment inside the hours alone", () => {
    const at = new Date("2026-12-01T17:00:00Z"); // 12:00
    expect(shiftIntoWindow(at, { from: 8, to: 18 }, zone)).toEqual(at);
  });
  it("moves the evening after 6 pm to the next morning", () => {
    expect(shiftIntoWindow(new Date("2026-12-01T23:30:00Z"), { from: 8, to: 18 }, zone).toISOString()).toBe("2026-12-02T13:00:00.000Z"); // 18:30 → next 08:00
  });
  it("moves night to the next morning", () => {
    expect(shiftIntoWindow(new Date("2026-12-02T03:30:00Z"), { from: 8, to: 18 }, zone).toISOString()).toBe("2026-12-02T13:00:00.000Z"); // 22:30 → 08:00
    expect(shiftIntoWindow(new Date("2026-12-01T09:10:00Z"), { from: 8, to: 18 }, zone).toISOString()).toBe("2026-12-01T13:00:00.000Z"); // 04:10 → 08:00
  });
});
