import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listFunnelCards, listTemplateCards } from "@/lib/websiteNicheTemplates";

describe("pictures of the templates", () => {
  it("every template has its picture (scripts/portadas/generar.mts makes them)", () => {
    const missing = [...listFunnelCards(), ...listTemplateCards()].map((c) => c.id).filter((id) => !existsSync(`public/plantillas/${id}.webp`));
    expect(missing).toEqual([]);
  });
});
