import { describe, expect, it } from "vitest";
import { commentsInPayload, fillTemplate, hasKeyword, matchRule, normalizeText, parseKeywords, whyNoMatch } from "./commentAutoReply";

describe("keywords", () => {
  it("normalizes case, accents and spacing", () => {
    expect(normalizeText("  ¡CUÁNTO   Vale!  ")).toBe("¡cuanto vale!");
    expect(parseKeywords("Info, PRECIO\nCuánto vale; info, #promo")).toEqual(["info", "precio", "cuanto vale", "promo"]);
  });

  it("matches whole words and phrases, not parts of words", () => {
    expect(hasKeyword("INFO por favor 🙏", ["info"])).toBe(true);
    expect(hasKeyword("Quiero información", ["info"])).toBe(false);
    expect(hasKeyword("¿Cuánto vale el blanqueamiento?", ["cuanto vale"])).toBe(true);
    expect(hasKeyword("info!!!", ["info"])).toBe(true);
    expect(hasKeyword("@ana mira esto", ["info"])).toBe(false);
  });

  it("counts the same word written another way: plural and stretched letters", () => {
    expect(hasKeyword("Laboratorios", ["laboratorio"])).toBe(true);
    expect(hasKeyword("LABORATORIOOO!!", ["laboratorio"])).toBe(true);
    expect(hasKeyword("infooo porfa", ["info"])).toBe(true);
    expect(hasKeyword("Quiero informacion", ["info"])).toBe(false);
    expect(hasKeyword("el infierno", ["info"])).toBe(false);
  });

  it("picks the oldest enabled rule for the network", () => {
    const rule = (id: string, keywords: string[], networks: string[], created: string, enabled = true) => ({
      id,
      keywords,
      networks,
      enabled,
      createdAt: new Date(created),
    });
    const rules = [
      rule("new", ["info"], ["facebook", "instagram"], "2026-10-05"),
      rule("old", ["info"], ["instagram"], "2026-10-01"),
      rule("off", ["precio"], ["facebook"], "2026-09-01", false),
    ];
    expect(matchRule(rules, "instagram", "info")?.id).toBe("old");
    expect(matchRule(rules, "facebook", "info")?.id).toBe("new");
    expect(matchRule(rules, "facebook", "precio")).toBeNull();
  });

  it("greets by first name or @username", () => {
    expect(fillTemplate("¡Hola {nombre}! Te escribimos", "Laura Gómez")).toBe("¡Hola Laura! Te escribimos");
    expect(fillTemplate("Hola {nombre}, revisa tu DM", "@ana.perez")).toBe("Hola @ana.perez, revisa tu DM");
    expect(fillTemplate("Hola {nombre}, revisa tu DM", null)).toBe("Hola, revisa tu DM");
    expect(fillTemplate("Hola {nombre} {apellido}", "Laura Gómez Ríos")).toBe("Hola Laura Gómez Ríos");
    expect(fillTemplate("Hola {nombre_completo}!", "Laura Gómez")).toBe("Hola Laura Gómez!");
    expect(fillTemplate("Hola {nombre} {apellido}", "@ana.perez")).toBe("Hola @ana.perez");
  });
});

describe("rules limited to some publications", () => {
  const base = { keywords: ["info"], networks: ["facebook", "instagram"], enabled: true, createdAt: new Date("2026-01-01") };
  const all = { ...base, id: "all" };
  const video = { ...base, id: "video", postTargets: [{ id: "111_222", network: "facebook", text: "Mi video", thumbnail: null }] };
  it("answers every post when the rule has no targets, and only its own post when it has", () => {
    expect(matchRule([all], "facebook", "info", "999_1")?.id).toBe("all");
    expect(matchRule([video], "facebook", "info", "111_222")?.id).toBe("video");
    expect(matchRule([video], "facebook", "info", "999_1")).toBeNull();
    expect(matchRule([video], "facebook", "info")).toBeNull();
  });
  it("falls through to a general rule for the other posts", () => {
    const rules = [{ ...video, createdAt: new Date("2026-01-01") }, { ...all, createdAt: new Date("2026-02-01") }];
    expect(matchRule(rules, "facebook", "info", "111_222")?.id).toBe("video");
    expect(matchRule(rules, "facebook", "info", "999_1")?.id).toBe("all");
  });
});

describe("commentsInPayload", () => {
  it("reads new Facebook comments and skips replies and the Page's own", () => {
    const change = (value: Record<string, unknown>) => ({ field: "feed", value: { item: "comment", verb: "add", post_id: "p1", parent_id: "p1", ...value } });
    const found = commentsInPayload({
      object: "page",
      entry: [
        {
          id: "page1",
          changes: [
            change({ comment_id: "c1", message: "INFO", from: { id: "u1", name: "Laura Gómez" }, created_time: 1791700000 }),
            change({ comment_id: "c2", message: "gracias", from: { id: "u2" }, parent_id: "c1" }),
            change({ comment_id: "c3", message: "Link en bio", from: { id: "page1" } }),
            change({ comment_id: "c4", verb: "edited", from: { id: "u3" } }),
            { field: "feed", value: { item: "reaction", verb: "add" } },
          ],
        },
      ],
    });
    expect(found).toEqual([
      {
        where: { fbPageId: "page1" },
        comment: { network: "facebook", commentId: "c1", text: "INFO", authorName: "Laura Gómez", createdAt: new Date(1791700000 * 1000), postId: "p1" },
      },
    ]);
  });

  it("reads new Instagram comments and skips replies and the account's own", () => {
    const found = commentsInPayload({
      object: "instagram",
      entry: [
        {
          id: "ig1",
          changes: [
            { field: "comments", value: { id: "ic1", text: "precio?", from: { id: "u9", username: "ana.perez" }, media: { id: "m1" } } },
            { field: "comments", value: { id: "ic2", text: "ok", from: { id: "u9", username: "ana.perez" }, parent_id: "ic1" } },
            { field: "comments", value: { id: "ic3", text: "Te escribimos", from: { id: "ig1", username: "clinica" } } },
          ],
        },
      ],
    });
    expect(found.map((f) => [f.where, f.comment.commentId, f.comment.authorName, f.comment.postId])).toEqual([[{ igUserId: "ig1" }, "ic1", "@ana.perez", "m1"]]);
  });

  it("ignores anything that isn't a comment payload", () => {
    expect(commentsInPayload(null)).toEqual([]);
    expect(commentsInPayload({ object: "whatsapp_business_account", entry: [{ id: "x", changes: [{ field: "messages", value: {} }] }] })).toEqual([]);
  });
});

describe("whyNoMatch", () => {
  const rule = { id: "r1", name: "Laboratorio", keywords: ["laboratorio"], networks: ["facebook"], enabled: true, createdAt: new Date("2026-12-01") };
  const comment = { network: "instagram" as const, text: "Laboratorio", postId: "p1", createdAt: new Date("2026-12-17") };
  it("says which condition kept each rule from answering", () => {
    expect(whyNoMatch([rule], comment)[0]).toContain("no responde en Instagram");
    expect(whyNoMatch([{ ...rule, networks: ["instagram"], postTargets: [{ id: "other", network: "instagram", text: "", thumbnail: null }] }], comment)[0]).toContain("otras publicaciones");
    expect(whyNoMatch([{ ...rule, networks: ["instagram"], keywords: ["info"] }], comment)[0]).toContain("no trae sus palabras");
    expect(whyNoMatch([{ ...rule, networks: ["instagram"], createdAt: new Date("2026-12-18") }], comment)[0]).toContain("después del comentario");
    expect(whyNoMatch([{ ...rule, networks: ["instagram"] }], comment)[0]).toContain("coincide");
  });
});

describe("postbacksInPayload", () => {
  const tap = (object: string, owner: string, sender: string, payload: string) => ({
    object,
    entry: [{ id: owner, messaging: [{ sender: { id: sender }, recipient: { id: owner }, timestamp: 1, postback: { mid: "m1", title: "Abrir", payload } }] }],
  });

  it("reads a tap on a flow button for Messenger and Instagram", async () => {
    const { postbacksInPayload } = await import("./commentAutoReply");
    expect(postbacksInPayload(tap("instagram", "ig1", "u9", "cf:cmabc12345678:1"))).toEqual([
      { where: { igUserId: "ig1" }, network: "instagram", senderId: "u9", mid: "m1", payload: "cf:cmabc12345678:1" },
    ]);
    expect(postbacksInPayload(tap("page", "p1", "u9", "cf:cmabc12345678:2"))[0].where).toEqual({ fbPageId: "p1" });
  });

  it("ignores other buttons, the account's own events and unknown objects", async () => {
    const { postbacksInPayload } = await import("./commentAutoReply");
    expect(postbacksInPayload(tap("instagram", "ig1", "u9", "otro"))).toEqual([]);
    expect(postbacksInPayload(tap("instagram", "ig1", "ig1", "cf:cmabc12345678:1"))).toEqual([]);
    expect(postbacksInPayload(tap("whatsapp_business_account", "x", "u9", "cf:cmabc12345678:1"))).toEqual([]);
  });
});
