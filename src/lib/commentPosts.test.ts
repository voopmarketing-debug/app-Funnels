import { describe, expect, it } from "vitest";
import { cleanPostTargets, ruleCoversPost } from "./commentPosts";

describe("cleanPostTargets", () => {
  it("keeps valid targets once, only https pictures, at most ten", () => {
    const list = cleanPostTargets([
      { id: "111_222", network: "facebook", text: "Video", thumbnail: "https://cdn.example/a.jpg" },
      { id: "111_222", network: "facebook", text: "Repetido", thumbnail: null },
      { id: "../me", network: "facebook", text: "malo", thumbnail: null },
      { id: "1789", network: "tiktok", text: "otra red", thumbnail: null },
      { id: "1790", network: "instagram", text: "Reel", thumbnail: "javascript:x" },
    ]);
    expect(list).toEqual([
      { id: "111_222", network: "facebook", text: "Video", thumbnail: "https://cdn.example/a.jpg" },
      { id: "1790", network: "instagram", text: "Reel", thumbnail: null },
    ]);
    expect(cleanPostTargets(Array.from({ length: 15 }, (_, i) => ({ id: `post${1000 + i}`, network: "facebook", text: "", thumbnail: null }))).length).toBe(10);
    expect(cleanPostTargets(null)).toEqual([]);
  });
  it("covers every post without targets and only the chosen ones with them", () => {
    expect(ruleCoversPost([], undefined)).toBe(true);
    const t = [{ id: "111_222", network: "facebook" as const, text: "", thumbnail: null }];
    expect(ruleCoversPost(t, "111_222")).toBe(true);
    expect(ruleCoversPost(t, "x")).toBe(false);
    expect(ruleCoversPost(t, undefined)).toBe(false);
  });
});
