import { cleanFirstButtons, cleanFlowSteps, INLINE_DELAY_SECONDS, parseFlowPayload, type FlowStep } from "@/lib/commentButtons";
import { cleanPostTargets, ruleCoversPost } from "@/lib/commentPosts";
import { normalizeText, parseKeywords } from "@/lib/commentKeywords";
import { Prisma, type CommentAutoReply } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { friendlyMetaError, MetaApiError } from "@/lib/metaSocial";
import { adComments, facebookComments, instagramComments, mergeComments, privateReplyToComment, replyToComment, sendFlowMessage, type CommentNetwork } from "@/lib/metaComments";
import { ensureCommentsWebhook } from "@/lib/metaSetup";
import { isRateLimited, recordRateLimitEvent } from "@/lib/rateLimit";

// ManyChat-style keyword answers for Facebook / Instagram comments. A new
// comment reaches handleIncomingComment from Meta's webhook (seconds) or from
// the sweep (every 10 minutes, and when someone opens Comentarios) in case a
// webhook never arrived. Each comment is answered at most once (the log row
// is claimed first), never by the AI: the texts are the owner's own.

export const MAX_RULES = 30;
const MAX_AUTO_REPLIES_PER_HOUR = 60;
// Comments older than this are left alone by the sweep (and nothing older
// than the rule itself is ever answered).
const SWEEP_LOOKBACK_MS = 48 * 60 * 60 * 1000;
const SWEEP_EVERY_MS = 2 * 60 * 1000;

export { normalizeText, parseKeywords };

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whole-word match, so "info" answers "Info por favor" but not "informal". The same word written another way
 * still counts: plural ("laboratorios") and stretched letters ("laboratoriooo", "infooo").
 */
export function hasKeyword(text: string, keywords: string[]): boolean {
  // Three identical letters in a row never happen in a Spanish word: it is a stretched one.
  const t = normalizeText(text).replace(/(\p{L})\1{2,}/gu, "$1");
  return keywords.some((k) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(k)}(e?s)?($|[^\\p{L}\\p{N}])`, "u").test(t));
}

type RuleLike = Pick<CommentAutoReply, "id" | "keywords" | "networks" | "enabled" | "createdAt"> & { postTargets?: CommentAutoReply["postTargets"] };

/** The oldest enabled rule for this network (and publication, when the rule is limited to some) whose keyword is in the comment. */
export function matchRule<R extends RuleLike>(rules: R[], network: CommentNetwork, text: string, postId?: string): R | null {
  return (
    [...rules]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .find((r) => r.enabled && r.networks.includes(network) && ruleCoversPost(cleanPostTargets(r.postTargets), postId) && hasKeyword(text, r.keywords)) ?? null
  );
}

/** Why each rule did not take this comment, in plain words (for the server log: "my rule did not fire" needs an answer). */
export function whyNoMatch<R extends RuleLike & { name?: string }>(
  rules: R[],
  comment: { network: CommentNetwork; text: string; postId?: string; createdAt: Date },
): string[] {
  return rules.map((r) => {
    const label = r.name ? `«${r.name}»` : r.id;
    if (!r.enabled) return `${label}: apagada`;
    if (r.createdAt.getTime() > comment.createdAt.getTime() + 60_000) return `${label}: se creó después del comentario`;
    if (!r.networks.includes(comment.network)) return `${label}: no responde en ${comment.network === "instagram" ? "Instagram" : "Facebook"} (solo ${r.networks.join(", ") || "ninguna red"})`;
    if (!ruleCoversPost(cleanPostTargets(r.postTargets), comment.postId)) return `${label}: está limitada a otras publicaciones`;
    if (!hasKeyword(comment.text, r.keywords)) return `${label}: el comentario no trae sus palabras (${r.keywords.join(", ")})`;
    return `${label}: coincide`;
  });
}

/**
 * {nombre}, {apellido} and {nombre_completo} → the person's data. On Instagram
 * only the @username is known, so it takes the place of the name.
 */
export function fillTemplate(template: string, authorName: string | null): string {
  const handle = authorName?.startsWith("@");
  const full = (authorName ?? "").trim();
  const parts = full.split(/\s+/).filter(Boolean);
  const first = handle ? full : (parts[0] ?? "");
  const last = handle ? "" : parts.slice(1).join(" ");
  return template
    .replace(/\{nombre_completo\}/gi, full)
    .replace(/\{nombre\}/gi, first)
    .replace(/\{apellido\}/gi, last)
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export type IncomingComment = {
  network: CommentNetwork;
  commentId: string;
  text: string;
  authorName: string | null;
  createdAt: Date;
  /** The publication the comment is on, when known. */
  postId?: string;
};

type Connection = { businessId: string; fbPageId: string; pageAccessToken: string };

export type AutoReplyOutcome = "no_match" | "duplicate" | "limited" | "sent" | "partial" | "failed";

/** Answers one new comment if a rule matches (idempotent per comment). */
export async function handleIncomingComment(
  connection: Connection,
  comment: IncomingComment,
  rules?: CommentAutoReply[],
): Promise<AutoReplyOutcome> {
  const all = rules ?? (await prisma.commentAutoReply.findMany({ where: { businessId: connection.businessId, enabled: true } }));
  const rule = matchRule(
    all.filter((r) => r.createdAt.getTime() <= comment.createdAt.getTime() + 60_000),
    comment.network,
    comment.text,
    comment.postId,
  );
  if (!rule) return "no_match";

  const limitKey = `comment-auto:${connection.businessId}`;
  if (await isRateLimited(limitKey, MAX_AUTO_REPLIES_PER_HOUR, 60 * 60 * 1000)) {
    console.warn("[comment auto-reply] hourly cap reached", connection.businessId);
    return "limited";
  }
  // Claim the comment before calling Meta: the webhook and the sweep can
  // both see it, and Meta retries webhooks.
  try {
    await prisma.commentAutoReplyLog.create({
      data: {
        businessId: connection.businessId,
        ruleId: rule.id,
        commentId: comment.commentId,
        network: comment.network,
        author: comment.authorName?.slice(0, 120) ?? null,
        comment: comment.text.slice(0, 1000),
        status: "pending",
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return "duplicate";
    throw err;
  }
  await recordRateLimitEvent(limitKey);

  const pageToken = decryptSecret(connection.pageAccessToken);
  const errors: string[] = [];
  let sent = 0;
  const attempts = (rule.publicReplies.length ? 1 : 0) + (rule.privateMessage ? 1 : 0);
  if (rule.publicReplies.length) {
    try {
      await replyToComment({ network: comment.network, commentId: comment.commentId, text: fillTemplate(pick(rule.publicReplies), comment.authorName), pageToken });
      sent++;
    } catch (err) {
      console.error("[comment auto-reply] public reply failed", err);
      errors.push(`Respuesta pública: ${friendlyMetaError(err, "Meta no la dejó publicar")}`);
    }
  }
  if (rule.privateMessage) {
    try {
      const hasSteps = cleanFlowSteps(rule.flowSteps).length > 0;
      await privateReplyToComment({
        pageId: connection.fbPageId,
        commentId: comment.commentId,
        text: fillTemplate(rule.privateMessage, comment.authorName),
        pageToken,
        buttons: cleanFirstButtons(rule.privateButtons, hasSteps),
        flow: hasSteps ? { ruleId: rule.id, nextIndex: 1 } : undefined,
      });
      sent++;
    } catch (err) {
      console.error("[comment auto-reply] private reply failed", err);
      errors.push(`Mensaje privado: ${friendlyMetaError(err, "Meta no lo dejó enviar")}`);
    }
  }
  const status: AutoReplyOutcome = sent === 0 ? "failed" : sent < attempts ? "partial" : "sent";
  await prisma.$transaction([
    prisma.commentAutoReplyLog.update({
      where: { businessId_commentId: { businessId: connection.businessId, commentId: comment.commentId } },
      data: { status, error: errors.join(" · ").slice(0, 500) || null },
    }),
    ...(sent > 0
      ? [
          prisma.commentAutoReply.update({ where: { id: rule.id }, data: { replyCount: { increment: 1 }, lastTriggeredAt: new Date() } }),
          // Answered: it leaves "Sin responder" in Comentarios.
          prisma.socialThreadState.upsert({
            where: { businessId_conversationId: { businessId: connection.businessId, conversationId: comment.commentId } },
            create: { businessId: connection.businessId, conversationId: comment.commentId, network: comment.network, resolvedAt: new Date() },
            update: { resolvedAt: new Date() },
          }),
        ]
      : []),
  ]);
  return status;
}

/**
 * Backstop for missed webhooks: reads each business's latest comments and
 * answers the new ones that match a rule. Throttled per business.
 */
/** `everyMs` is how soon the same business may be checked again (the cron uses the default; a person looking at the panel needs it faster). */
export async function sweepCommentAutoReplies(options: { businessIds?: string[]; force?: boolean; everyMs?: number } = {}): Promise<{ businesses: number; answered: number }> {
  const connections = await prisma.socialConnection.findMany({
    where: {
      ...(options.businessIds && { businessId: { in: options.businessIds } }),
      fbPageId: { not: null },
      pageAccessToken: { not: null },
      business: { commentAutoReplies: { some: { enabled: true } } },
    },
    select: { businessId: true, fbPageId: true, igUserId: true, pageAccessToken: true, adAccountId: true, userAccessToken: true },
    take: 100,
  });
  let answered = 0;
  for (const c of connections) {
    const key = `comment-sweep:${c.businessId}`;
    if (!options.force && (await isRateLimited(key, 1, options.everyMs ?? SWEEP_EVERY_MS))) continue;
    await recordRateLimitEvent(key);
    // Every connected Page is re-subscribed once a day, so clients who saved their rule before this existed also get instant answers.
    if (!(await isRateLimited(`comment-sub:${c.businessId}`, 1, 24 * 60 * 60 * 1000))) {
      await recordRateLimitEvent(`comment-sub:${c.businessId}`);
      await subscribePageToComments(c.fbPageId!, decryptSecret(c.pageAccessToken!));
    }
    try {
      answered += await sweepBusiness({
        businessId: c.businessId,
        fbPageId: c.fbPageId!,
        pageAccessToken: c.pageAccessToken!,
        igUserId: c.igUserId,
        adAccountId: c.adAccountId,
        userAccessToken: c.userAccessToken,
      });
    } catch (err) {
      console.error("[comment auto-reply] sweep failed", c.businessId, err);
    }
  }
  return { businesses: connections.length, answered };
}

async function sweepBusiness(c: Connection & { igUserId: string | null; adAccountId: string | null; userAccessToken: string | null }): Promise<number> {
  const rules = await prisma.commentAutoReply.findMany({ where: { businessId: c.businessId, enabled: true } });
  const networks = new Set(rules.flatMap((r) => r.networks));
  const pageToken = decryptSecret(c.pageAccessToken);
  const [fb, ig, ads] = await Promise.all([
    networks.has("facebook") ? facebookComments(c.fbPageId, pageToken) : [],
    networks.has("instagram") && c.igUserId ? instagramComments(c.igUserId, pageToken) : [],
    // Comments on ads ("Comenta INFO" campaigns) live on their own, often hidden, posts.
    c.adAccountId && c.userAccessToken
      ? adComments({ adAccountId: c.adAccountId, userToken: decryptSecret(c.userAccessToken), pageId: c.fbPageId, igUserId: c.igUserId, pageToken }).catch((err) => {
          console.error("[comment auto-reply] ad comments failed", c.businessId, err);
          return [];
        })
      : [],
  ]);
  const since = Date.now() - SWEEP_LOOKBACK_MS;
  const fresh = mergeComments([...fb, ...ig], ads.filter((m) => networks.has(m.network))).filter(
    (m) => !m.answered && !m.hidden && Date.parse(m.createdAt) >= since,
  );
  const all = [...fb, ...ig, ...ads];
  console.info(
    "[comment auto-reply] sweep",
    c.businessId,
    `read ${all.length} (instagram ${ig.length}, facebook ${fb.length}, ads ${ads.length}) · already answered ${all.filter((m) => m.answered).length} · hidden ${all.filter((m) => m.hidden).length} · new ${fresh.length} · rules ${rules.length}`,
  );
  if (fresh.length === 0) return 0;
  const done = await prisma.commentAutoReplyLog.findMany({
    where: { businessId: c.businessId, commentId: { in: fresh.map((m) => m.id) } },
    select: { commentId: true },
  });
  const seen = new Set(done.map((d) => d.commentId));
  let answered = 0;
  for (const m of fresh) {
    if (seen.has(m.id)) continue;
    const incoming = { network: m.network, commentId: m.id, text: m.text, authorName: m.authorName.startsWith("Alguien") ? null : m.authorName, createdAt: new Date(m.createdAt), postId: m.post.id };
    const outcome = await handleIncomingComment(c, incoming, rules);
    console.info("[comment auto-reply]", m.network, m.id, "on post", m.post.id, "→", outcome);
    if (outcome === "no_match") console.info("[comment auto-reply] no rule took", JSON.stringify(m.text.slice(0, 60)), "→", whyNoMatch(rules, incoming).join(" | "));
    if (outcome === "sent" || outcome === "partial") {
      answered++;
      // The instant webhook should have answered this one: seeing this line means Meta did not notify us.
      console.warn("[comment auto-reply] RESCATADO por la revisión: Meta no avisó al instante", m.network, m.id, "negocio", c.businessId);
    }
    if (outcome === "limited") break;
  }
  return answered;
}

/**
 * Asks Meta to send this Page's new comments to our webhook. Instagram
 * comments ride on the same Page subscription. Best effort: the sweep still
 * answers within minutes if this fails.
 */
export async function subscribePageToComments(pageId: string, pageToken: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const url = new URL(`https://graph.facebook.com/v21.0/${pageId}/subscribed_apps`);
    url.searchParams.set("subscribed_fields", "feed,messages,messaging_postbacks");
    url.searchParams.set("access_token", pageToken);
    const res = await fetch(url, { method: "POST", cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string; code?: number } };
    if (!res.ok || json.error) throw new MetaApiError(json.error?.message ?? `Meta respondió ${res.status}`, json.error?.code);
    return { ok: true };
  } catch (err) {
    console.error("[comment auto-reply] page subscription failed", err);
    return { ok: false, error: friendlyMetaError(err) };
  }
}

/** Who is connected to a Page / Instagram account (several businesses could share one). */
export async function connectionsFor(where: { fbPageId: string } | { igUserId: string }) {
  const rows = await prisma.socialConnection.findMany({ where, select: { businessId: true, fbPageId: true, pageAccessToken: true } });
  return rows.filter((r): r is Connection => !!r.fbPageId && !!r.pageAccessToken);
}

// ---- Webhook payload ----

export type WebhookComment = { where: { fbPageId: string } | { igUserId: string }; comment: IncomingComment };

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const rec = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : undefined);

/** New top-level comments by other people, in Meta's webhook payload. */
export function commentsInPayload(payload: unknown): WebhookComment[] {
  const body = rec(payload);
  const entries = Array.isArray(body?.entry) ? body.entry : [];
  const out: WebhookComment[] = [];
  for (const e of entries) {
    const entry = rec(e);
    const ownerId = str(entry?.id);
    if (!ownerId) continue;
    for (const c of Array.isArray(entry?.changes) ? entry.changes : []) {
      const change = rec(c);
      const value = rec(change?.value);
      if (!value) continue;
      const from = rec(value.from);
      if (body?.object === "page" && change?.field === "feed") {
        const commentId = str(value.comment_id);
        // Only new comments on a post (not replies inside a thread), not the Page's own.
        if (value.item !== "comment" || value.verb !== "add" || !commentId || value.parent_id !== value.post_id || from?.id === ownerId) continue;
        const created = typeof value.created_time === "number" ? new Date(value.created_time * 1000) : new Date();
        out.push({
          where: { fbPageId: ownerId },
          comment: { network: "facebook", commentId, text: str(value.message) ?? "", authorName: str(from?.name) ?? null, createdAt: created, postId: str(value.post_id) },
        });
      } else if (body?.object === "instagram" && change?.field === "comments") {
        const commentId = str(value.id);
        if (!commentId || value.parent_id || from?.id === ownerId) continue;
        const username = str(from?.username);
        out.push({
          where: { igUserId: ownerId },
          comment: { network: "instagram", commentId, text: str(value.text) ?? "", authorName: username ? `@${username}` : null, createdAt: new Date(), postId: str(rec(value.media)?.id) },
        });
      }
    }
  }
  return out;
}

// While someone has the panel open, the page and the notification poll check
// the comments themselves: Meta's webhook can be late or not configured, and
// the scheduled job only runs a few times a day, so waiting for either left
// people looking at a comment nobody had answered.
const lastNudge = new Map<string, number>();

/** Checks this business's new comments at most once per `everyMs` in this server instance, before touching the database. */
export async function nudgeCommentAutoReplies(businessIds: string[], everyMs = 30_000): Promise<void> {
  const now = Date.now();
  const due = businessIds.filter((id) => now - (lastNudge.get(id) ?? 0) >= everyMs);
  if (due.length === 0) return;
  for (const id of due) lastNudge.set(id, now);
  await sweepCommentAutoReplies({ businessIds: due, everyMs });
}

let lastAll = 0;

/**
 * A pulse for every business at once, driven by traffic that already arrives all day (WhatsApp webhooks, open panels):
 * at most once every 2 minutes per server, and each business is still throttled in the database.
 */
export async function maybeSweepAllComments(): Promise<void> {
  if (Date.now() - lastAll < 2 * 60 * 1000) return;
  lastAll = Date.now();
  await ensureCommentsWebhook();
  await sweepCommentAutoReplies({ everyMs: 2 * 60 * 1000 });
}

// ---- Button taps: the next message of the flow ----

export type WebhookPostback = { where: { fbPageId: string } | { igUserId: string }; network: CommentNetwork; senderId: string; mid: string; payload: string };

/** Taps on a flow button (Messenger "page" and Instagram payloads carry them under `messaging`). */
export function postbacksInPayload(payload: unknown): WebhookPostback[] {
  const body = rec(payload);
  const object = body?.object;
  if (object !== "page" && object !== "instagram") return [];
  const out: WebhookPostback[] = [];
  for (const e of Array.isArray(body?.entry) ? body.entry : []) {
    const entry = rec(e);
    const ownerId = str(entry?.id);
    if (!ownerId) continue;
    for (const m of Array.isArray(entry?.messaging) ? entry.messaging : []) {
      const messaging = rec(m);
      const postback = rec(messaging?.postback);
      const senderId = str(rec(messaging?.sender)?.id);
      const data = str(postback?.payload);
      if (!postback || !senderId || !data || senderId === ownerId || !parseFlowPayload(data)) continue;
      out.push({
        where: object === "page" ? { fbPageId: ownerId } : { igUserId: ownerId },
        network: object === "page" ? "facebook" : "instagram",
        senderId,
        mid: str(postback.mid) ?? `${senderId}:${data}:${str(messaging?.timestamp) ?? ""}`,
        payload: data,
      });
    }
  }
  return out;
}

export type FlowOutcome = "sent" | "scheduled" | "duplicate" | "ignored" | "failed";

// Meta lets us write for 24 hours after the person's last tap; stop a little before.
const FLOW_WINDOW_MS = 23.5 * 60 * 60 * 1000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type FlowContext = { network: CommentNetwork; recipientId: string; windowStart: Date };

/**
 * Sends message `index` of a flow and, while the messages go on by themselves, the ones after it. Short pauses are
 * waited here (up to INLINE_DELAY_SECONDS in total); longer ones leave the message in the queue (CommentFlowJob).
 * `pauseDone`: the pause of the first message is already over (a queued message waking up).
 */
async function deliverFlow(connection: Connection, rule: CommentAutoReply, steps: FlowStep[], index: number, ctx: FlowContext, options: { pauseDone?: boolean; budgetMs?: number } = {}): Promise<FlowOutcome> {
  let budgetMs = options.budgetMs ?? INLINE_DELAY_SECONDS * 1000;
  let skipPause = options.pauseDone ?? false;
  for (let i = index; i <= steps.length; i++) {
    const step = steps[i - 1];
    if (Date.now() - ctx.windowStart.getTime() > FLOW_WINDOW_MS) {
      console.warn("[comment flow] window closed, message not sent", rule.id, i);
      return "failed";
    }
    const pause = skipPause ? 0 : (step.delay ?? 0) * 1000;
    skipPause = false;
    if (pause > 0) {
      if (pause <= budgetMs && pause <= INLINE_DELAY_SECONDS * 1000) {
        await sleep(pause);
        budgetMs -= pause;
      } else {
        await prisma.commentFlowJob.create({
          data: { businessId: connection.businessId, ruleId: rule.id, network: ctx.network, recipientId: ctx.recipientId, stepIndex: i, windowStart: ctx.windowStart, runAt: new Date(Date.now() + pause) },
        });
        return "scheduled";
      }
    }
    const goesOn = i < steps.length;
    try {
      await sendFlowMessage({
        pageId: connection.fbPageId,
        recipientId: ctx.recipientId,
        text: fillTemplate(step.text, null),
        pageToken: decryptSecret(connection.pageAccessToken),
        buttons: goesOn ? step.buttons : step.buttons.filter((b) => !b.next),
        flow: goesOn && !step.auto ? { ruleId: rule.id, nextIndex: i + 1 } : undefined,
      });
    } catch (err) {
      console.error("[comment flow] message failed", rule.id, i, err);
      return "failed";
    }
    if (!(goesOn && step.auto)) return "sent";
  }
  return "sent";
}

/** The person tapped «siguiente»: sends the next message of the rule's flow (and its buttons). */
export async function handleFlowPostback(connection: Connection, postback: WebhookPostback): Promise<FlowOutcome> {
  const parsed = parseFlowPayload(postback.payload);
  if (!parsed) return "ignored";
  const rule = await prisma.commentAutoReply.findFirst({ where: { id: parsed.ruleId, businessId: connection.businessId } });
  const steps = cleanFlowSteps(rule?.flowSteps);
  if (!rule || !steps[parsed.index - 1]) return "ignored";
  // Meta retries deliveries and people double-tap: each tap is answered once.
  const key = `comment-flow:${connection.businessId}:${postback.mid}`;
  if (await isRateLimited(key, 1, 6 * 60 * 60 * 1000)) return "duplicate";
  await recordRateLimitEvent(key);
  return deliverFlow(connection, rule, steps, parsed.index, { network: postback.network, recipientId: postback.senderId, windowStart: new Date() });
}

/** Sends the flow messages whose pause is over (queued by deliverFlow). Returns how many it handled. */
export async function runDueFlowJobs(limit = 20): Promise<number> {
  const due = await prisma.commentFlowJob.findMany({ where: { status: "pending", runAt: { lte: new Date() } }, orderBy: { runAt: "asc" }, take: limit });
  let handled = 0;
  for (const job of due) {
    // Only one server takes each job.
    const claimed = await prisma.commentFlowJob.updateMany({ where: { id: job.id, status: "pending" }, data: { status: "running" } });
    if (claimed.count === 0) continue;
    handled++;
    let outcome: FlowOutcome = "failed";
    let error: string | null = null;
    try {
      const [connection, rule] = await Promise.all([
        prisma.socialConnection.findUnique({ where: { businessId: job.businessId }, select: { fbPageId: true, pageAccessToken: true } }),
        prisma.commentAutoReply.findFirst({ where: { id: job.ruleId, businessId: job.businessId } }),
      ]);
      const steps = cleanFlowSteps(rule?.flowSteps);
      if (!connection?.fbPageId || !connection.pageAccessToken || !rule || !steps[job.stepIndex - 1]) {
        error = "La regla o la conexión ya no existe";
      } else {
        outcome = await deliverFlow({ businessId: job.businessId, fbPageId: connection.fbPageId, pageAccessToken: connection.pageAccessToken }, rule, steps, job.stepIndex, { network: job.network as CommentNetwork, recipientId: job.recipientId, windowStart: job.windowStart }, { pauseDone: true });
      }
    } catch (err) {
      error = err instanceof Error ? err.message.slice(0, 300) : "Error";
    }
    await prisma.commentFlowJob.update({ where: { id: job.id }, data: { status: outcome === "failed" ? "failed" : "done", error } });
  }
  return handled;
}

let lastFlowRun = 0;

/** At most every 15 seconds per server: called from the places that already run all day (panel poll, WhatsApp webhook, cron). */
export async function maybeRunFlowJobs(): Promise<void> {
  if (Date.now() - lastFlowRun < 15_000) return;
  lastFlowRun = Date.now();
  await runDueFlowJobs();
}
