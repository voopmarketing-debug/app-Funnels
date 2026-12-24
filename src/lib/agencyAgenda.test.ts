import { describe, expect, it } from "vitest";
import { answerLabel, colombiaSlot, isQualifiedLead } from "./agencyAgenda";
import { renderAgencyAgendaPage } from "./agencyAgendaPage";
import { createHash } from "node:crypto";

describe("isQualifiedLead", () => {
  it("sends only low-volume visitors who are just browsing to WhatsApp", () => {
    expect(isQualifiedLead({ negocio: "clinica", mensajes: "menos_50", inicio: "averiguando" })).toBe(false);
    expect(isQualifiedLead({ negocio: "clinica", mensajes: "menos_50", inicio: "este_mes" })).toBe(true);
    expect(isQualifiedLead({ negocio: "tienda", mensajes: "300_1000", inicio: "averiguando" })).toBe(true);
  });
});

describe("colombiaSlot", () => {
  it("reads the slot in Colombia time", () => {
    expect(colombiaSlot("2026-10-12", "10:00")?.toISOString()).toBe("2026-10-12T15:00:00.000Z");
    expect(colombiaSlot("12/10/2026", "10:00")).toBeNull();
  });
});

describe("answerLabel", () => {
  it("turns stored values into what the visitor read", () => {
    expect(answerLabel("mensajes", "300_1000")).toBe("300 a 1.000");
    expect(answerLabel("negocio", undefined)).toBe("—");
  });
});

describe("renderAgencyAgendaPage", () => {
  it("allows exactly its own inline script and the booking endpoints", () => {
    const { html, csp } = renderAgencyAgendaPage({ crmUrl: "https://agente.funnelslabs.app/api/agenda-llamada" });
    const script = html.match(/<script>([\s\S]*)<\/script>/)![1];
    const hash = createHash("sha256").update(script).digest("base64");
    expect(csp).toContain(`script-src 'sha256-${hash}'`);
    expect(csp).toContain("connect-src https://script.google.com https://script.googleusercontent.com https://agente.funnelslabs.app");
    expect(script).not.toMatch(/<\/script/i);
  });

  it("the new version has the same steps, its own look, and marks its bookings", () => {
    const crmUrl = "https://agente.funnelslabs.app/api/agenda-llamada";
    const current = renderAgencyAgendaPage({ crmUrl });
    const nueva = renderAgencyAgendaPage({ crmUrl, version: "nueva" });
    const scriptOf = (html: string) => html.match(/<script>([\s\S]*)<\/script>/)![1];
    expect(nueva.csp).toContain(`script-src 'sha256-${createHash("sha256").update(scriptOf(nueva.html)).digest("base64")}'`);
    expect(scriptOf(nueva.html)).toContain('"origen":"nueva"');
    expect(scriptOf(nueva.html).replace(',"origen":"nueva"', "")).toBe(scriptOf(current.html));
    expect(current.html).not.toContain('class="lado"');
    expect(nueva.html).toContain('class="lado"');
  });
});

import { withLatestBooking } from "@/lib/agencyAgendaServer";

describe("withLatestBooking", () => {
  const first = "📅 Agendó por agenda.funnelslabs.app para el 2026-10-13 a las 13:00 (hora Colombia).\n• Negocio: Clínica";
  const second = "📅 Agendó por agenda.funnelslabs.app para el 2026-10-15 a las 15:00 (hora Colombia).\n• Negocio: Clínica";

  it("starts the notes with the summary when there were none", () => {
    expect(withLatestBooking(null, first)).toBe(first);
  });

  it("replaces the earlier booking instead of repeating it", () => {
    const notes = withLatestBooking(withLatestBooking(null, first), second);
    expect(notes).toBe(second);
    expect(notes.match(/Agendó por/g)).toHaveLength(1);
  });

  it("keeps what the team wrote", () => {
    const notes = withLatestBooking(`Prefiere que le escriban en la tarde\n\n${first}`, second);
    expect(notes).toBe(`Prefiere que le escriban en la tarde\n\n${second}`);
  });

  it("cleans up copies that already piled up", () => {
    const notes = withLatestBooking(`${first}\n\n${first}\n\n${first}`, second);
    expect(notes).toBe(second);
  });
});
