import { describe, expect, it } from "vitest";
import { agendaName } from "./agendaPage";
import { draftToParam, parseAgendaDraft } from "./agendaDraft";

describe("the name a calendar shows", () => {
  it("is the one written for it, or the business's", () => {
    expect(agendaName({ displayName: "Áurea Dental" }, "Agencia")).toBe("Áurea Dental");
    for (const none of [null, undefined, { displayName: null }, { displayName: "  " }]) expect(agendaName(none, "Agencia")).toBe("Agencia");
  });

  it("travels in the editor's preview before it is saved, also when it was cleared", () => {
    const base = { style: "clasico", primaryColor: "#1f6feb", title: "", subtitle: "", address: "", mapUrl: "", logoUrl: "", askNote: true, services: [], fields: [] };
    expect(parseAgendaDraft(draftToParam({ ...base, displayName: "Áurea" }))?.name).toBe("Áurea");
    expect(parseAgendaDraft(draftToParam({ ...base, displayName: "" }))?.name).toBe("");
  });
});
