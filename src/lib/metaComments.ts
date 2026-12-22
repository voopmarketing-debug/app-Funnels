import { MetaApiError, graph } from "@/lib/metaSocial";
import { safeMediaUrl } from "@/lib/metaInbox";
import { flowPayload } from "@/lib/commentButtons";

// Comments on the connected Page's Facebook posts and Instagram media, read
// live from the Graph API and answered by people on the team (publicly, or
// with Meta's one-time private reply). Needs pages_read_user_content +
// pages_manage_engagement (Facebook) and instagram_manage_comments.

export type CommentNetwork = "facebook" | "instagram";

export type CommentReply = { id: string; text: string; createdAt: string; fromUs: boolean; authorName: string };

export type SocialComment = {
  id: string;
  network: CommentNetwork;
  post: { id: string; text: string; permalink: string | null; image: string | null };
  /** Set when the comment is on a post used by an ad (dark posts included). */
  ad: { name: string; campaign: string | null } | null;
  authorName: string;
  /** False when Meta didn't say who wrote it (the name shown is a placeholder). */
  authorKnown: boolean;
  text: string;
  createdAt: string;
  hidden: boolean;
  likeCount: number;
  replies: CommentReply[];
  /** The Page / account already answered it publicly. */
  answered: boolean;
};

/** Meta allows one private reply per comment, within this window. */
export const PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const POSTS = "12";
const COMMENTS = "25";

type FbComment = {
  id: string;
  message?: string;
  created_time: string;
  from?: { id: string; name?: string };
  is_hidden?: boolean;
  like_count?: number;
  comments?: { data: FbComment[] };
};
type FbPost = { id: string; message?: string; permalink_url?: string; full_picture?: string; comments?: { data: FbComment[] } };

const FB_POST_FIELDS = `id,message,permalink_url,full_picture,comments.order(reverse_chronological).limit(${COMMENTS}){id,message,created_time,from,is_hidden,like_count,comments.limit(10){id,message,created_time,from}}`;

function fbPostComments(p: FbPost, pageId: string): SocialComment[] {
  return (p.comments?.data ?? [])
    // The Page's own top-level comments (e.g. a pinned "link en la bio") aren't questions to answer.
    .filter((c) => c.from?.id !== pageId)
    .map((c) => {
      const replies = (c.comments?.data ?? []).map((r) => ({
        id: r.id,
        text: r.message ?? "",
        createdAt: r.created_time,
        fromUs: r.from?.id === pageId,
        authorName: r.from?.id === pageId ? "Tú" : r.from?.name ?? "Alguien",
      }));
      return {
        id: c.id,
        network: "facebook" as const,
        post: { id: p.id, text: p.message ?? "", permalink: p.permalink_url ?? null, image: safeMediaUrl(p.full_picture) },
        ad: null,
        // Without pages_read_user_content Meta leaves out who wrote it.
        authorName: c.from?.name ?? "Alguien en Facebook",
        authorKnown: !!c.from?.name,
        text: c.message ?? "",
        createdAt: c.created_time,
        hidden: !!c.is_hidden,
        likeCount: c.like_count ?? 0,
        replies,
        answered: replies.some((r) => r.fromUs),
      };
    });
}

export async function facebookComments(pageId: string, pageToken: string): Promise<SocialComment[]> {
  const res = await graph<{ data: FbPost[] }>(`${pageId}/posts`, { fields: FB_POST_FIELDS, limit: POSTS }, pageToken);
  return res.data.flatMap((p) => fbPostComments(p, pageId));
}

type IgComment = {
  id: string;
  text?: string;
  username?: string;
  timestamp: string;
  hidden?: boolean;
  like_count?: number;
  from?: { id: string; username?: string };
  replies?: { data: IgComment[] };
};
type IgMedia = {
  id: string;
  caption?: string;
  permalink?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  comments?: { data: IgComment[] };
};

const IG_MEDIA_FIELDS = `id,caption,permalink,media_type,media_url,thumbnail_url,comments.limit(${COMMENTS}){id,text,username,timestamp,hidden,like_count,from,replies.limit(10){id,text,username,timestamp,from}}`;

function igMediaComments(m: IgMedia, igUserId: string): SocialComment[] {
  const isUs = (c: IgComment) => c.from?.id === igUserId;
  return (m.comments?.data ?? [])
    .filter((c) => !isUs(c))
    .map((c) => {
      const replies = (c.replies?.data ?? [])
        .map((r) => ({
          id: r.id,
          text: r.text ?? "",
          createdAt: r.timestamp,
          fromUs: isUs(r),
          authorName: isUs(r) ? "Tú" : r.username ? `@${r.username}` : "Alguien",
        }))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return {
        id: c.id,
        network: "instagram" as const,
        post: {
          id: m.id,
          text: m.caption ?? "",
          permalink: m.permalink ?? null,
          image: safeMediaUrl(m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url ?? m.thumbnail_url),
        },
        ad: null,
        authorName: c.username ? `@${c.username}` : c.from?.username ? `@${c.from.username}` : "Alguien en Instagram",
        authorKnown: !!(c.username || c.from?.username),
        text: c.text ?? "",
        createdAt: c.timestamp,
        hidden: !!c.hidden,
        likeCount: c.like_count ?? 0,
        replies,
        answered: replies.some((r) => r.fromUs),
      };
    });
}

export async function instagramComments(igUserId: string, pageToken: string): Promise<SocialComment[]> {
  const res = await graph<{ data: IgMedia[] }>(`${igUserId}/media`, { fields: IG_MEDIA_FIELDS, limit: POSTS }, pageToken);
  return res.data.flatMap((m) => igMediaComments(m, igUserId));
}

// ---- Ads ----

type RawAd = {
  id: string;
  name?: string;
  updated_time?: string;
  campaign?: { name?: string };
  creative?: { effective_object_story_id?: string; effective_instagram_media_id?: string };
};

// Ads come and go; recent ones (running or just paused) are where comments still arrive.
const AD_STATUSES = JSON.stringify(["ACTIVE", "PAUSED", "ADSET_PAUSED", "CAMPAIGN_PAUSED"]);
const MAX_AD_POSTS = 15;

/**
 * Comments on the posts the business's ads run on. Facebook ads usually use
 * "dark" posts that never show on the Page (so facebookComments can't see
 * them); several ads can share one post. The ad list needs the user token
 * (ads_read); the posts and comments are read with the Page token, and only
 * posts of the connected Page are kept.
 */
export async function adComments(params: {
  adAccountId: string;
  userToken: string;
  pageId: string;
  igUserId: string | null;
  pageToken: string;
  /** Filled in with how many ad posts Meta wouldn't let us read (so the page can say so). */
  stats?: { unreadable: number };
}): Promise<SocialComment[]> {
  const ads = await graph<{ data: RawAd[] }>(
    `${params.adAccountId}/ads`,
    {
      fields: "id,name,updated_time,campaign{name},creative{effective_object_story_id,effective_instagram_media_id}",
      effective_status: AD_STATUSES,
      limit: "50",
    },
    params.userToken,
  );
  const recent = [...ads.data].sort((a, b) => (b.updated_time ?? "").localeCompare(a.updated_time ?? ""));
  const fbAd = new Map<string, { name: string; campaign: string | null }>();
  const igAd = new Map<string, { name: string; campaign: string | null }>();
  for (const ad of recent) {
    const info = { name: ad.name ?? "Anuncio", campaign: ad.campaign?.name ?? null };
    const story = ad.creative?.effective_object_story_id;
    // Story ids are "<pageId>_<postId>": anything else belongs to another Page.
    if (story && story.startsWith(`${params.pageId}_`) && !fbAd.has(story) && fbAd.size < MAX_AD_POSTS) fbAd.set(story, info);
    const media = ad.creative?.effective_instagram_media_id;
    if (media && params.igUserId && !igAd.has(media) && igAd.size < MAX_AD_POSTS) igAd.set(media, info);
  }

  // One read per post: Meta no longer accepts the batched `?ids=` form on
  // current API versions. A post that can't be read (deleted, no access) is
  // skipped instead of failing every ad.
  const readEach = async <T,>(ids: string[], fields: string): Promise<[string, T][]> => {
    const reads = await Promise.all(
      ids.map(async (id): Promise<[string, T] | null> => {
        try {
          return [id, await graph<T>(id, { fields }, params.pageToken)];
        } catch (err) {
          if (err instanceof MetaApiError && err.needsReconnect) throw err;
          console.error("[social comments] ad post unreadable", id, err);
          if (params.stats) params.stats.unreadable += 1;
          return null;
        }
      }),
    );
    return reads.filter((r): r is [string, T] => r !== null);
  };
  const [fbPosts, igMedia] = await Promise.all([
    readEach<FbPost>([...fbAd.keys()], FB_POST_FIELDS),
    params.igUserId ? readEach<IgMedia>([...igAd.keys()], IG_MEDIA_FIELDS) : Promise.resolve([] as [string, IgMedia][]),
  ]);
  return [
    ...fbPosts.flatMap(([id, p]) => fbPostComments(p, params.pageId).map((c) => ({ ...c, ad: fbAd.get(id) ?? null }))),
    ...igMedia.flatMap(([id, m]) => igMediaComments(m, params.igUserId!).map((c) => ({ ...c, ad: igAd.get(id) ?? null }))),
  ];
}

/** Organic + ad comments without duplicates (a boosted post shows up in both): the ad label wins. */
export function mergeComments(organic: SocialComment[], ads: SocialComment[]): SocialComment[] {
  const byId = new Map(organic.map((c) => [c.id, c]));
  for (const c of ads) byId.set(c.id, { ...(byId.get(c.id) ?? c), ad: c.ad });
  return [...byId.values()];
}

/** Permissions the comments section needs; without the first one Meta leaves out who wrote each comment. */
export const COMMENT_PERMISSIONS = ["pages_read_user_content", "pages_manage_engagement", "instagram_manage_comments"] as const;

/** Which of the comment permissions this login did not grant (null when Meta can't say). */
export async function missingCommentPermissions(userToken: string): Promise<string[] | null> {
  try {
    const res = await graph<{ data: { permission: string; status: string }[] }>("me/permissions", {}, userToken);
    const granted = new Set(res.data.filter((p) => p.status === "granted").map((p) => p.permission));
    return COMMENT_PERMISSIONS.filter((p) => !granted.has(p));
  } catch {
    return null;
  }
}

/** Comment ids are opaque Meta ids: digits, letters and "_". */
export const isCommentId = (id: string) => /^[A-Za-z0-9_]{4,120}$/.test(id);

async function graphPost(path: string, params: Record<string, string>, token: string, body?: unknown): Promise<Record<string, unknown>> {
  const url = new URL(`https://graph.facebook.com/v21.0/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  const res = await fetch(url, {
    method: "POST",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number; error_user_msg?: string } };
  if (!res.ok || json.error) {
    const err = json.error ?? {};
    throw new MetaApiError(err.error_user_msg || err.message || `Meta respondió ${res.status}`, err.code);
  }
  return json as Record<string, unknown>;
}

/** Public answer under the comment, as the Page / Instagram account. */
export async function replyToComment(params: { network: CommentNetwork; commentId: string; text: string; pageToken: string }): Promise<void> {
  const edge = params.network === "facebook" ? "comments" : "replies";
  await graphPost(`${params.commentId}/${edge}`, { message: params.text }, params.pageToken);
}

/** Hidden comments stay visible only to their author and their friends. */
export async function setCommentHidden(params: { network: CommentNetwork; commentId: string; hidden: boolean; pageToken: string }): Promise<void> {
  const field = params.network === "facebook" ? "is_hidden" : "hide";
  await graphPost(params.commentId, { [field]: String(params.hidden) }, params.pageToken);
}

/**
 * Meta's "private reply": one Messenger / Instagram Direct message to the
 * person who commented, allowed once per comment and within 7 days of it.
 */
/** Meta's buttons for a message: links open the page, "next" ones come back to us as a postback carrying the rule and the message to send. */
type MetaButton = { type: "postback"; title: string; payload: string } | { type: "web_url"; url: string; title: string };

function metaButtons(buttons: { text: string; url?: string; next?: boolean }[], flow?: { ruleId: string; nextIndex: number }): MetaButton[] {
  return buttons.flatMap<MetaButton>((b) =>
    b.next && flow
      ? [{ type: "postback" as const, title: b.text, payload: flowPayload(flow.ruleId, flow.nextIndex) }]
      : b.url
        ? [{ type: "web_url" as const, url: b.url, title: b.text }]
        : [],
  );
}

type MessageButton = { text: string; url?: string; next?: boolean };

/** Text with up to three buttons; when Meta won't take the button template, the links go inside the text. */
async function sendWithButtons(params: { pageId: string; recipient: Record<string, string>; text: string; pageToken: string; buttons: MessageButton[]; flow?: { ruleId: string; nextIndex: number } }): Promise<void> {
  const { pageId, recipient, pageToken } = params;
  const links = params.buttons.filter((b) => b.url);
  const asLinks = () => (links.length ? `${params.text}\n\n${links.map((b) => `${b.text}: ${b.url}`).join("\n")}` : params.text).slice(0, 2000);
  const buttons = metaButtons(params.buttons, params.flow);
  if (buttons.length === 0) {
    await graphPost(`${pageId}/messages`, {}, pageToken, { recipient, message: { text: params.text.slice(0, 2000) } });
    return;
  }
  if (params.text.length > 640) {
    await graphPost(`${pageId}/messages`, {}, pageToken, { recipient, message: { text: asLinks() } });
    return;
  }
  try {
    await graphPost(`${pageId}/messages`, {}, pageToken, {
      recipient,
      message: { attachment: { type: "template", payload: { template_type: "button", text: params.text, buttons } } },
    });
  } catch (err) {
    if (err instanceof MetaApiError && (err.needsReconnect || /already|ya se|7 days|7 días|too old|expired/i.test(err.message))) throw err;
    await graphPost(`${pageId}/messages`, {}, pageToken, { recipient, message: { text: asLinks() } });
  }
}

export async function privateReplyToComment(params: { pageId: string; commentId: string; text: string; pageToken: string; buttons?: MessageButton[]; flow?: { ruleId: string; nextIndex: number } }): Promise<void> {
  try {
    await sendWithButtons({ pageId: params.pageId, recipient: { comment_id: params.commentId }, text: params.text, pageToken: params.pageToken, buttons: params.buttons ?? [], flow: params.flow });
  } catch (err) {
    if (err instanceof MetaApiError && /already|ya se/i.test(err.message)) {
      throw new MetaApiError("Ya le enviaste un mensaje privado por este comentario: Meta solo deja uno.", err.code, true);
    }
    if (err instanceof MetaApiError && /7 days|7 días|too old|expired/i.test(err.message)) {
      throw new MetaApiError("Meta solo deja escribir por privado durante los 7 días siguientes al comentario.", err.code, true);
    }
    throw err;
  }
}

/** A follow-up message to someone who just tapped a button (their id comes with the tap; the 24-hour window is open). */
export async function sendFlowMessage(params: { pageId: string; recipientId: string; text: string; pageToken: string; buttons: MessageButton[]; flow?: { ruleId: string; nextIndex: number } }): Promise<void> {
  await sendWithButtons({ pageId: params.pageId, recipient: { id: params.recipientId }, text: params.text, pageToken: params.pageToken, buttons: params.buttons, flow: params.flow });
}

export type RulePost = { id: string; network: CommentNetwork; text: string; type: string; isVideo: boolean; thumbnail: string | null; permalink: string | null; publishedAt: string };

/** The latest publications of the Page and the Instagram account, to choose which ones an auto-reply covers. */
export async function recentPostsForRules(params: { pageId: string; igUserId: string | null; pageToken: string }): Promise<RulePost[]> {
  const [fb, ig] = await Promise.all([
    graph<{ data: { id: string; message?: string; created_time: string; permalink_url?: string; full_picture?: string; status_type?: string }[] }>(
      `${params.pageId}/posts`,
      { fields: "id,message,created_time,permalink_url,full_picture,status_type", limit: "30" },
      params.pageToken,
    ).catch((err) => {
      if (err instanceof MetaApiError && err.needsReconnect) throw err;
      return { data: [] };
    }),
    params.igUserId
      ? graph<{ data: { id: string; caption?: string; media_type?: string; media_product_type?: string; permalink?: string; thumbnail_url?: string; media_url?: string; timestamp: string }[] }>(
          `${params.igUserId}/media`,
          { fields: "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp", limit: "30" },
          params.pageToken,
        ).catch((err) => {
          if (err instanceof MetaApiError && err.needsReconnect) throw err;
          return { data: [] };
        })
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const posts: RulePost[] = [
    ...fb.data.map((p) => ({
      id: p.id,
      network: "facebook" as const,
      text: p.message ?? "",
      type: p.status_type === "added_video" ? "Video" : p.status_type === "added_photos" ? "Foto" : "Publicación",
      isVideo: p.status_type === "added_video",
      thumbnail: safeMediaUrl(p.full_picture),
      permalink: p.permalink_url ?? null,
      publishedAt: p.created_time,
    })),
    ...ig.data.map((m) => ({
      id: m.id,
      network: "instagram" as const,
      text: m.caption ?? "",
      type: m.media_product_type === "REELS" ? "Reel" : m.media_type === "VIDEO" ? "Video" : m.media_type === "CAROUSEL_ALBUM" ? "Carrusel" : "Foto",
      isVideo: m.media_type === "VIDEO",
      thumbnail: safeMediaUrl(m.media_type === "VIDEO" ? m.thumbnail_url : (m.media_url ?? m.thumbnail_url)),
      permalink: m.permalink ?? null,
      publishedAt: m.timestamp,
    })),
  ];
  return posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * Fresh picture links for publications a rule already points to. Meta's image links are signed and
 * expire after a few days, so the link saved when the rule was created stops loading; the post id never
 * changes, so the picture is asked for again each time the rules are shown. A post that can't be read
 * (deleted, no access) is simply left out and the screen falls back to the saved picture or the network's letters.
 */
export async function freshPostThumbnails(params: { targets: { id: string; network: CommentNetwork }[]; pageToken: string }): Promise<Map<string, string>> {
  const unique = Array.from(new Map(params.targets.map((t) => [t.id, t])).values()).slice(0, 24);
  const found = new Map<string, string>();
  await Promise.all(
    unique.map(async (t) => {
      try {
        let url: string | null;
        if (t.network === "facebook") {
          url = safeMediaUrl((await graph<{ full_picture?: string }>(t.id, { fields: "full_picture" }, params.pageToken)).full_picture);
        } else {
          const m = await graph<{ media_type?: string; media_url?: string; thumbnail_url?: string }>(t.id, { fields: "media_type,media_url,thumbnail_url" }, params.pageToken);
          url = safeMediaUrl(m.media_type === "VIDEO" ? m.thumbnail_url : (m.media_url ?? m.thumbnail_url));
        }
        if (url) found.set(t.id, url);
      } catch {
        // Not readable right now: keep what is saved.
      }
    }),
  );
  return found;
}
