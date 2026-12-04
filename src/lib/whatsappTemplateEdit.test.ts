import { afterEach, describe, expect, it, vi } from "vitest";
import { editWhatsAppTemplate } from "./whatsapp";

afterEach(() => vi.unstubAllGlobals());

describe("editWhatsAppTemplate", () => {
  it("replaces the components of the template by its id and returns it to review", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await editWhatsAppTemplate({
      accessToken: "token",
      metaTemplateId: "12345",
      category: "UTILITY",
      bodyText: "Hola {{1}}, tu cita es mañana. Te esperamos.",
      bodyExamples: ["Ana"],
      buttons: [{ type: "URL", text: "Ver cita", url: "https://ejemplo.com/cita" }],
    });
    expect(result.status).toBe("PENDING");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/12345$/);
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as { category: string; components: { type: string }[] };
    expect(body.category).toBe("UTILITY");
    expect(body.components.map((c) => c.type)).toEqual(["BODY", "BUTTONS"]);
  });

  it("turns Meta's refusal into an error with its reason", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "Invalid parameter", error_user_msg: "El texto no puede terminar con una variable." } }), { status: 400 })));
    await expect(editWhatsAppTemplate({ accessToken: "t", metaTemplateId: "1", bodyText: "Hola {{1}}" })).rejects.toThrow(/terminar con una variable/);
  });
});
