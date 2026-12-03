import { describe, expect, it } from "vitest";
import { checkFlow } from "./flow";
import { FLOW_LIBRARY, PLACEHOLDER, libraryFlow, libraryProblems } from "./flowLibrary";
import { startFlow, type FlowIo } from "./interpreter";
import { flowIssues } from "./stepIssues";
import type { LeadView } from "./text";

describe("flow library", () => {
  it("every ready-made flow is valid and has unique keys", () => {
    expect(libraryProblems()).toEqual([]);
    const keys = FLOW_LIBRARY.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(libraryFlow("bienvenida-menu")?.title).toBeTruthy();
    expect(libraryFlow("nope")).toBeNull();
  });

  it("flows that ask for the person's data cannot be switched on as they come", () => {
    const needsData = FLOW_LIBRARY.filter((f) => JSON.stringify(f.flow).match(PLACEHOLDER));
    expect(needsData.length).toBeGreaterThan(0);
    for (const f of needsData) {
      const checked = checkFlow(f.flow);
      if (!checked.ok) throw new Error("invalid");
      expect(Object.keys(flowIssues(checked.flow)).length).toBeGreaterThan(0);
    }
  });

  it("the welcome menu greets by name and waits for a choice", async () => {
    const lead: LeadView = { name: "Ana", phone: "1", email: null, tags: [], stageId: "s", appointmentAt: null, lastText: "hola", businessName: "Clínica Sol", agendaUrl: null, timeZone: "America/Bogota", hour: 10 };
    const sent: string[] = [];
    const never = async () => {};
    const io: FlowIo = {
      lead: () => lead,
      now: () => new Date("2026-12-01T15:00:00Z"),
      sendText: async (t) => void sent.push(t),
      sendButtons: never,
      sendList: async (t) => void sent.push(t),
      react: never,
      addNote: never,
      notifyTeam: never,
      classify: async () => null,
      applyAction: never,
      http: never,
      roundRobin: never,
      startFlow: never,
    };
    const flow = checkFlow(libraryFlow("bienvenida-menu")?.flow);
    if (!flow.ok) throw new Error("invalid");
    const r = await startFlow(flow.flow, io);
    expect(r.status).toBe("WAITING_REPLY");
    expect(sent[0]).toContain("Hola Ana");
    expect(sent[0]).toContain("Clínica Sol");
  });
});
