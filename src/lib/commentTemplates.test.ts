import { describe, expect, it } from "vitest";
import { COMMENT_TEMPLATES, commentTemplate } from "./commentTemplates";

describe("commentTemplates", () => {
  it("every template is a usable rule", () => {
    const keys = new Set<string>();
    for (const t of COMMENT_TEMPLATES) {
      expect(keys.has(t.key)).toBe(false);
      keys.add(t.key);
      expect(t.rule.keywords.split(",").filter((k) => k.trim()).length).toBeGreaterThan(0);
      expect(t.rule.publicReplies.length).toBeGreaterThan(0);
      expect(t.rule.privateMessage.length).toBeLessThanOrEqual(1000);
      expect(t.rule.networks.every((n) => n === "facebook" || n === "instagram")).toBe(true);
    }
  });
  it("finds one by key and ignores unknown keys", () => {
    expect(commentTemplate("descuento")?.name).toBe("Código de descuento");
    expect(commentTemplate("nope")).toBeNull();
    expect(commentTemplate(undefined)).toBeNull();
  });
});
