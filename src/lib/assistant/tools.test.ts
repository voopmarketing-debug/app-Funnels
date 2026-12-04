import { describe, expect, it } from "vitest";
import { AGENCY_MODE_TOOLS, BUSINESS_TOOLS, READ_TOOL_LABELS, ToolInputError, buildProposal, isProposeTool, runReadTool } from "./tools";

const mine = [{ id: "biz1", name: "Clínica Sonrisa", role: "OWNER" }];
const scope = { businesses: mine, agencyUserId: null };
const ALL_TOOLS = [...BUSINESS_TOOLS, ...AGENCY_MODE_TOOLS];

describe("tool definitions", () => {
  it("sends plain JSON Schema objects with unique names", () => {
    for (const set of [BUSINESS_TOOLS, AGENCY_MODE_TOOLS]) {
      const names = set.map((t) => t.name);
      expect(new Set(names).size).toBe(names.length);
    }
    for (const t of ALL_TOOLS) {
      expect(t.input_schema.type).toBe("object");
      expect(t.input_schema).not.toHaveProperty("$schema");
      expect(t.description?.length).toBeGreaterThan(20);
    }
  });

  it("labels every read tool and tells proposals apart", () => {
    for (const t of ALL_TOOLS) {
      if (isProposeTool(t.name)) expect(t.name.startsWith("propose_")).toBe(true);
      else expect(READ_TOOL_LABELS[t.name]).toBeTruthy();
    }
  });
});

describe("scope", () => {
  it("never reads a business the person can't open", async () => {
    await expect(runReadTool("get_business", { businessId: "someone-else" }, scope)).rejects.toBeInstanceOf(ToolInputError);
    await expect(runReadTool("read_conversations", { businessId: "someone-else" }, scope)).rejects.toThrow(/no es el que está activo/);
  });

  it("keeps business chats to one business and agency tools to the agency", () => {
    const business = BUSINESS_TOOLS.map((t) => t.name);
    const agency = AGENCY_MODE_TOOLS.map((t) => t.name);
    expect(business).not.toContain("list_my_businesses");
    expect(business).not.toContain("agency_clients");
    expect(agency).toContain("agency_clients");
    expect(agency.some((n) => n.startsWith("propose_"))).toBe(false);
  });

  it("refuses agency tools outside the agency mode", async () => {
    await expect(runReadTool("agency_clients", {}, scope)).rejects.toThrow(/desconocida/);
  });

  it("lists only the person's own businesses", async () => {
    expect(await runReadTool("list_my_businesses", {}, scope)).toEqual([{ id: "biz1", name: "Clínica Sonrisa", role: "OWNER" }]);
  });

  it("rejects unknown tools and malformed input before touching data", async () => {
    await expect(runReadTool("drop_database", {}, scope)).rejects.toThrow(/desconocida/);
    await expect(runReadTool("find_contacts", { businessId: "biz1", query: "a" }, scope)).rejects.toThrow(/Datos inválidos/);
  });

  it("won't propose changes for another business", async () => {
    await expect(
      buildProposal("propose_agent_enabled", { businessId: "someone-else", enabled: false, explanation: "x" }, mine),
    ).rejects.toThrow(/no es el que está activo/);
  });
});

describe("proposals", () => {
  it("builds a prompt card without writing anything", async () => {
    const p = await buildProposal(
      "propose_agent_prompt",
      { businessId: "biz1", systemPrompt: "Eres parte del equipo de Clínica Sonrisa. ".repeat(3), tone: "cercano", explanation: "Agrega horarios" },
      mine,
    );
    expect(p.kind).toBe("propose_agent_prompt");
    expect(p.preview.title).toMatch(/prompt/i);
    expect(p.preview.body).toContain("Clínica Sonrisa");
  });

  it("normalizes template names and comment keywords", async () => {
    const t = await buildProposal(
      "propose_whatsapp_template",
      { businessId: "biz1", name: "Recordatorio Cita!", category: "UTILITY", bodyText: "Hola, te recordamos tu cita de mañana.", explanation: "x" },
      mine,
    );
    expect(t.payload.name).toBe("recordatorio_cita");

    const r = await buildProposal(
      "propose_comment_rule",
      { businessId: "biz1", name: "Info", keywords: ["INFO", "Cuánto"], networks: ["instagram"], publicReplies: ["¡Hola {nombre}!"], explanation: "x" },
      mine,
    );
    expect(r.payload.keywords).toEqual(["info", "cuanto"]);
  });

  it("sends the model back to fix a template Meta would reject, and lets a good one through", async () => {
    await expect(
      buildProposal("propose_whatsapp_template", { businessId: "biz1", name: "oferta", category: "UTILITY", bodyText: "Hola [nombre del lead], aprovecha el descuento de este mes en tu próxima visita.", explanation: "x" }, mine),
    ).rejects.toThrow(/Meta rechazaría/);
    await expect(
      buildProposal("propose_whatsapp_template", { businessId: "biz1", name: "novedades", category: "MARKETING", bodyText: "Mira todo aquí: https://bit.ly/abc123 y escríbenos cuando quieras.", explanation: "x" }, mine),
    ).rejects.toThrow(/acortados/);
    const ok = await buildProposal(
      "propose_whatsapp_template",
      { businessId: "biz1", name: "recordatorio_cita", category: "UTILITY", bodyText: "Hola [nombre del lead], te recordamos tu cita el [fecha de la cita] a las [hora de la cita]. Si no puedes asistir, avísanos por aquí.", explanation: "x" },
      mine,
    );
    expect(ok.preview.lines.some((l) => l.label === "Ojo")).toBe(false);
  });

  it("builds the card of a new flow, and sends back an outline that does not hold together", async () => {
    const ok = await buildProposal(
      "propose_flow",
      {
        businessId: "biz1",
        name: "Precios",
        trigger: { kind: "keywords", keywords: ["precio"] },
        start: "a",
        steps: [{ id: "a", type: "message", text: "Hola [nombre del lead]", next: "b" }, { id: "b", type: "tag", tag: "Pidió precio" }],
        summary: "Responde por precio.",
        explanation: "x",
      },
      mine,
    );
    expect(ok.preview.title).toMatch(/Flujo nuevo/);
    expect(ok.preview.body).toContain("Hola [nombre del lead]");
    await expect(
      buildProposal("propose_flow", { businessId: "biz1", name: "x", trigger: { kind: "new_conversation" }, start: "a", steps: [{ id: "a", type: "message" }], summary: "x", explanation: "x" }, mine),
    ).rejects.toThrow(/no quedó bien armado/);
  });

  it("lets the assistant read and edit flows, only inside one business", () => {
    const names = BUSINESS_TOOLS.map((t) => t.name);
    for (const n of ["list_flows", "get_flow", "propose_flow_edit", "propose_flow"]) expect(names).toContain(n);
    expect(AGENCY_MODE_TOOLS.map((t) => t.name)).not.toContain("propose_flow_edit");
  });

  it("offers a ready-made automation tool that needs approved templates", () => {
    const tool = BUSINESS_TOOLS.find((t) => t.name === "propose_recipe");
    expect(tool).toBeTruthy();
    expect(AGENCY_MODE_TOOLS.some((t) => t.name === "propose_recipe")).toBe(false);
  });

  it("asks for content when a rule or broadcast has nothing to send", async () => {
    await expect(
      buildProposal("propose_comment_rule", { businessId: "biz1", name: "x", keywords: ["info"], networks: ["facebook"], publicReplies: [], explanation: "x" }, mine),
    ).rejects.toThrow(/respuesta pública/);
    await expect(buildProposal("propose_broadcast", { businessId: "biz1", explanation: "x" }, mine)).rejects.toThrow(/mensaje o una plantilla/);
  });
});
