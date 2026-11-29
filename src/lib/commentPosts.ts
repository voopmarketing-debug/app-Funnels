// The publications an automatic reply to comments is limited to. Pure on
// purpose: the editor (a client component) and the server both use it.

export type PostTarget = { id: string; network: "facebook" | "instagram"; text: string; thumbnail: string | null };

export const MAX_POST_TARGETS = 10;

/** The valid targets (known network, Meta-shaped id), without repeats and at most ten. */
export function cleanPostTargets(value: unknown): PostTarget[] {
  if (!Array.isArray(value)) return [];
  const out: PostTarget[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const id = typeof t.id === "string" ? t.id : "";
    const network = t.network === "facebook" || t.network === "instagram" ? t.network : null;
    if (!network || !/^[A-Za-z0-9_]{4,120}$/.test(id) || out.some((o) => o.id === id)) continue;
    const thumbnail = typeof t.thumbnail === "string" && /^https:\/\//.test(t.thumbnail) ? t.thumbnail.slice(0, 2000) : null;
    out.push({ id, network, text: String(t.text ?? "").slice(0, 140), thumbnail });
    if (out.length === MAX_POST_TARGETS) break;
  }
  return out;
}

/** True when the rule has no limit (empty list) or the post is one of its targets. */
export function ruleCoversPost(targets: PostTarget[], postId: string | undefined): boolean {
  if (targets.length === 0) return true;
  return !!postId && targets.some((t) => t.id === postId);
}
