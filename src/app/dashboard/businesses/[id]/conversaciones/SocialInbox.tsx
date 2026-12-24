import "../chats.css";
import { IconText } from "@/components/Icon";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { MetaApiError, friendlyMetaError } from "@/lib/metaSocial";
import { REPLY_WINDOW_MS, isMissingPermission, listThreads, threadMessages, type InboxMessage, type InboxNetwork, type InboxThread } from "@/lib/metaInbox";
import { cachedThreads } from "@/lib/inboxCache";
import { FacebookGlyph, InstagramGlyph } from "../redes/icons";
import { shortDateTime } from "../redes/format";
import { threadFlags } from "@/lib/threadState";
import { InboxPoller, LinkPending, ReplyBox, ResolveButton, ScrollToBottom, ThreadMenu } from "../redes/mensajes/inboxControls";
import { FitHeight } from "../crm/FitHeight";
import { AgentSwitcher } from "../AgentSwitcher";
import { ChannelSwitch } from "./ChannelSwitch";

// Messenger + Instagram Direct inside Conversaciones (channel picked with ?canal=), answered by people on the team
// (the AI agent only attends WhatsApp). Read live from Meta on every visit (and every 30 s while open and in use);
// only read/resolved state is stored here.

const FILTERS = [
  { key: "pendientes", label: "Abiertas" },
  { key: "sin-leer", label: "Sin leer" },
  { key: "cerradas", label: "Cerradas" },
  { key: "todos", label: "Todas" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const NETWORK_STYLE: Record<InboxNetwork, { label: string; color: string; glyph: React.ReactNode; tile: string }> = {
  facebook: { label: "Messenger", color: "var(--series-fb)", glyph: <FacebookGlyph />, tile: "linear-gradient(135deg, #1877f2, #0b55c4)" },
  instagram: { label: "Instagram", color: "var(--series-ig)", glyph: <InstagramGlyph />, tile: "linear-gradient(135deg, #f58529, #dd2a7b 55%, #8134af)" },
};

type Row = InboxThread & { unread: boolean; waiting: boolean; resolved: boolean; answered: boolean };

const nowMs = () => Date.now();

function listTime(iso: string, now: number): string {
  const diff = now - Date.parse(iso);
  if (diff < 60_000) return "ahora";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h`;
  return shortDateTime(iso).split(",")[0];
}

const initials = (name: string) =>
  name
    .replace(/^@/, "")
    .split(/[\s._]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function Avatar({ name, network }: { name: string; network: InboxNetwork }) {
  const n = NETWORK_STYLE[network];
  return (
    <span className="relative flex-none self-start">
      <span className="ch-av">{initials(name)}</span>
      <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ring-2 ring-surface [&_svg]:h-2.5 [&_svg]:w-2.5" style={{ background: n.tile }}>
        {n.glyph}
      </span>
    </span>
  );
}

function MessageBubble({ m }: { m: InboxMessage }) {
  return (
    <div className={`flex ${m.fromCustomer ? "justify-start" : "justify-end"}`}>
      <div
        className="ch-globo space-y-1.5"
        data-de={m.fromCustomer ? "customer" : "human"}
        data-primero=""
      >
        {m.storyNote && <p className="text-xs italic text-ink-muted">{m.storyNote}</p>}
        {m.attachments.map((a, i) =>
          a.kind === "image" ? (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt="Imagen enviada" className="max-h-64 max-w-full rounded-xl object-contain" loading="lazy" />
            </a>
          ) : a.kind === "video" ? (
            <video key={i} src={a.url} controls className="max-h-64 rounded-xl" />
          ) : a.kind === "audio" ? (
            <audio key={i} src={a.url} controls className="max-w-full" />
          ) : (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="block text-accent underline">
              <IconText text={`📎 ${a.name ?? "Archivo adjunto"}`} />
            </a>
          ),
        )}
        {m.text && <p className="whitespace-pre-wrap break-words text-ink">{m.text}</p>}
        {!m.text && m.attachments.length === 0 && !m.storyNote && <p className="text-xs italic text-ink-muted">Mensaje que Meta no deja mostrar aquí</p>}
        <p className="text-[12px] text-ink-faint">{m.fromCustomer ? "" : "Tu equipo · "}{shortDateTime(m.createdAt)}</p>
      </div>
    </div>
  );
}

export type InboxSearch = { c?: string; f?: string; q?: string };
export type SocialChannel = "facebook" | "instagram";

function InboxSkeleton() {
  return (
    <div className="ch-marco max-md:h-[calc(100dvh-12rem)] max-md:min-h-[22rem] max-md:overflow-hidden max-md:rounded-[22px]" aria-busy="true">
      <div className="ch-panel ch-lista space-y-3 p-3">
        <div className="h-9 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-9 animate-pulse rounded-lg bg-surface-2" />
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex gap-3 pt-2">
            <div className="h-10 w-10 flex-none animate-pulse rounded-full bg-surface-2" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-1/2 animate-pulse rounded bg-surface-2" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-surface-2" />
            </div>
          </div>
        ))}
      </div>
      <div className="ch-panel ch-claro hidden flex-1 items-center justify-center p-10 text-sm text-ink-muted md:flex">Trayendo tus mensajes de Meta…</div>
    </div>
  );
}

function PaneSkeleton() {
  return (
    <>
      <div className="flex-1 space-y-3 p-4" aria-busy="true">
        {[["w-2/5", "justify-start"], ["w-1/2", "justify-end"], ["w-1/3", "justify-start"]].map(([w, side], i) => (
          <div key={i} className={`flex ${side}`}>
            <div className={`h-12 animate-pulse rounded-2xl bg-surface-2 ${w}`} />
          </div>
        ))}
        <p className="pt-2 text-center text-xs text-ink-muted">Cargando la conversación…</p>
      </div>
      <div className="p-3">
        <div className="h-11 animate-pulse rounded-lg bg-surface-2" />
      </div>
    </>
  );
}

export default async function SocialConversations({ id, canal, sp }: { id: string; canal: SocialChannel; sp: InboxSearch }) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const [membership, memberships] = await Promise.all([
    prisma.membership.findUnique({
      where: { userId_businessId: { userId: session.user.id, businessId: id } },
      include: { business: { select: { name: true, socialConnection: true } } },
    }),
    prisma.membership.findMany({ where: { userId: session.user.id }, include: { business: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } }),
  ]);
  if (!membership) notFound();
  const connection = membership.business.socialConnection;
  const canManage = membership.role !== "MEMBER";
  const switchers = (
    <>
      <AgentSwitcher businesses={memberships.map((m) => m.business)} currentId={id} section="conversaciones" />
      <ChannelSwitch businessId={id} active={canal} facebook={!!connection?.fbPageId} instagram={!!connection?.igUserId} />
    </>
  );

  const connected = connection?.fbPageId && connection.pageAccessToken && (canal === "facebook" || connection.igUserId);
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3 md:hidden">
        <h1 className="text-xl font-bold">Conversaciones</h1>
      </div>
      <InboxPoller />
      <FitHeight bleed>
        {connected ? (
          <Suspense key={`${canal}:${sp.f ?? ""}:${sp.q ?? ""}`} fallback={<InboxSkeleton />}>
            <InboxBody
              businessId={id}
              canal={canal}
              sp={sp}
              canManage={canManage}
              switchers={switchers}
              pageId={connection.fbPageId!}
              igUserId={connection.igUserId}
              encryptedPageToken={connection.pageAccessToken!}
            />
          </Suspense>
        ) : (
          <div className="ch-marco max-md:flex-col max-md:overflow-hidden max-md:rounded-[22px]">
            <div className="ch-panel ch-lista">
              <div className="ch-cabeza">
                <h2 className="ch-titulo hidden md:block">Chats</h2>
                {switchers}
              </div>
            </div>
            <div className="ch-panel ch-claro ch-vacio">
              <p className="text-xl font-semibold tracking-tight">Conecta tu {canal === "facebook" ? "página de Facebook" : "Instagram"}</p>
              <Link href={`/dashboard/businesses/${id}/redes`} className="ch-boton" data-tono="lima">
                Conectar redes
              </Link>
            </div>
          </div>
        )}
      </FitHeight>
    </div>
  );
}

async function InboxBody({
  businessId: id,
  canal,
  sp,
  canManage,
  switchers,
  pageId,
  igUserId,
  encryptedPageToken,
}: {
  businessId: string;
  canal: SocialChannel;
  sp: InboxSearch;
  canManage: boolean;
  switchers: React.ReactNode;
  pageId: string;
  igUserId: string | null;
  encryptedPageToken: string;
}) {
  const filter: FilterKey = FILTERS.some((f) => f.key === sp.f) ? (sp.f as FilterKey) : "pendientes";
  const query = (sp.q ?? "").trim().toLowerCase();
  const pageToken = decryptSecret(encryptedPageToken);
  const networks: InboxNetwork[] = [canal];

  let missingPermission = false;
  let needsReconnect = false;
  const errors: string[] = [];
  const fetched = await Promise.all(
    networks.map((network) =>
      cachedThreads(id, network, () => listThreads({ pageId, igUserId, pageToken, network })).catch((err) => {
        if (err instanceof MetaApiError && err.needsReconnect) needsReconnect = true;
        else if (isMissingPermission(err)) missingPermission = true;
        else errors.push(`${NETWORK_STYLE[network].label}: ${friendlyMetaError(err)}`);
        console.error(`[social inbox] ${network} threads failed`, err);
        return [] as InboxThread[];
      }),
    ),
  );
  const threads = fetched.flat();
  const states = await prisma.socialThreadState.findMany({ where: { businessId: id, conversationId: { in: threads.map((t) => t.id) } } });
  const stateById = new Map(states.map((s) => [s.conversationId, s]));

  const rows: Row[] = threads
    .map((t) => {
      // Read / answered / closed marks by the team; a new message from the customer reopens the thread.
      const { unread, waiting, answered, closed } = threadFlags(t, stateById.get(t.id));
      return { ...t, unread, waiting, answered, resolved: closed };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const inRange = rows;

  const visible = inRange.filter(
    (r) =>
      (filter === "todos" || (filter === "pendientes" ? !r.resolved : filter === "cerradas" ? r.resolved : r.unread)) &&
      (!query || r.customerName.toLowerCase().includes(query) || r.snippet.toLowerCase().includes(query)),
  );
  const counts = {
    pendientes: inRange.filter((r) => !r.resolved).length,
    "sin-leer": inRange.filter((r) => r.unread).length,
    cerradas: inRange.filter((r) => r.resolved).length,
    todos: inRange.length,
  };

  // Only a conversation of this Page's list is shown (the id comes from the URL).
  const selected = sp.c ? (rows.find((r) => r.id === sp.c) ?? null) : null;
  const now = nowMs();

  const href = (over: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged = { canal, f: filter, q: sp.q ?? "", c: sp.c ?? "", ...over };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "f" && v === "pendientes")) p.set(k, v);
    return `?${p.toString()}`;
  };

  return (
    <div
      className={`ch-marco ${
        selected
          ? "max-md:fixed max-md:inset-0 max-md:z-50 max-md:h-[100dvh] max-md:!bg-[#e4e7e0] max-md:pt-[env(safe-area-inset-top,0px)]"
          : "max-md:h-[calc(100dvh-12rem)] max-md:min-h-[22rem] max-md:overflow-hidden max-md:rounded-[22px]"
      }`}
    >
      {/* Conversation list (hidden on phones while one is open). */}
      <aside className={`ch-panel ch-lista ${selected ? "max-md:!hidden" : ""}`}>
        <div className="ch-cabeza">
          <h2 className="ch-titulo hidden md:block">Chats</h2>
          {switchers}
          <form className="ch-busca" action="">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="flex-none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </svg>
            <input type="hidden" name="canal" value={canal} />
            {filter !== "pendientes" && <input type="hidden" name="f" value={filter} />}
            <label htmlFor="inbox-search" className="sr-only">
              Buscar
            </label>
            <input
              id="inbox-search"
              name="q"
              type="search"
              defaultValue={sp.q ?? ""}
              placeholder="Buscar"
              className="max-md:!text-base"
            />
          </form>
          <div role="tablist" className="ch-filtros">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={href({ f: f.key, c: null })}
                role="tab"
                aria-selected={filter === f.key}
                className="ch-filtro"
              >
                {f.label} <span className="tabular-nums">{counts[f.key]}</span>
              </Link>
            ))}
          </div>
        </div>
        {(missingPermission || needsReconnect) && (
          <div className="space-y-2 border-b border-border p-3">
            <p className="text-sm font-semibold text-ink">{needsReconnect ? "Tu conexión con Facebook venció" : "Falta permiso para leer tus mensajes"}</p>
            {canManage ? (
              <a href={`/api/social/meta/connect?businessId=${id}`} className="inline-block rounded-lg px-3 py-2 text-xs font-semibold text-white" style={{ background: "#1877f2" }}>
                Reconectar con Facebook
              </a>
            ) : (
              <p className="text-xs text-ink-muted">Pídele al dueño que reconecte Facebook.</p>
            )}
          </div>
        )}
        {errors.length > 0 && <p className="border-b border-border p-3 text-xs text-ink-muted">Meta no devolvió algunos mensajes: {errors.join(" · ")}</p>}
          <ul className="ch-items">
            {visible.map((r) => (
              <li key={r.id} className="relative">
                <Link
                  href={href({ c: r.id })}
                  aria-current={selected?.id === r.id ? "true" : undefined}
                  data-on={selected?.id === r.id ? "" : undefined}
                  className="ch-item !pr-11"
                >
                  <Avatar name={r.customerName} network={r.network} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`truncate text-sm ${r.unread ? "font-bold text-ink" : "font-medium text-ink"}`}>{r.customerName}</p>
                      <span className="flex flex-none items-center text-xs text-ink-muted">
                        {listTime(r.updatedAt, now)}
                        <LinkPending />
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-xs ${r.unread ? "font-semibold text-ink" : "text-ink-muted"}`}>
                        {r.lastFromCustomer ? "" : "Tú: "}
                        {r.snippet || "Archivo o foto"}
                      </p>
                      {r.unread && <span className="ml-auto h-2.5 w-2.5 flex-none rounded-full bg-accent" aria-label="Sin leer" />}
                      {r.resolved ? (
                        <span className="ml-auto flex-none text-[11px] text-ink-muted">✓ Cerrada</span>
                      ) : r.answered ? (
                        <span className="ml-auto flex-none text-[11px] text-ink-muted">✓ Respondida</span>
                      ) : null}
                    </div>
                  </div>
                </Link>
                {/* Outside the link (a button can't live inside one): the conversation's "⋯" menu. */}
                {/* No transform here: it would make the menu's fixed position relative to this box. */}
                <div className={`absolute inset-y-0 right-1.5 flex items-center ${selected?.id === r.id ? "[&>button]:text-[#0b0d0b]" : ""}`}>
                  <ThreadMenu
                    businessId={id}
                    thread={{ conversationId: r.id, network: r.network, recipientId: r.customerId }}
                    flags={{ unread: r.unread, answered: r.answered, closed: r.resolved }}
                  />
                </div>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-ink-muted">
                {rows.length === 0 ? "Todavía no hay mensajes." : filter === "pendientes" ? "Todo al día." : "Nada con estos filtros."}
              </li>
            )}
          </ul>
      </aside>

      {/* Open conversation. */}
        <section className={`ch-panel ch-chat ch-claro ${selected ? "" : "max-md:!hidden"}`}>
          {selected ? (
            <>
              <div className="ch-barra justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <Link href={href({ c: null })} className="rounded-lg px-2 py-1 text-ink-muted hover:bg-surface-2 hover:text-ink md:hidden" aria-label="Volver a la lista">
                    ←
                  </Link>
                  <Avatar name={selected.customerName} network={selected.network} />
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold leading-tight tracking-tight md:text-xl">{selected.customerName}</p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <span className="h-2 w-2 rounded-full" style={{ background: NETWORK_STYLE[selected.network].color }} />
                      {NETWORK_STYLE[selected.network].label}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {selected.answered && <span className="rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted">✓ Respondida</span>}
                  <ResolveButton
                    businessId={id}
                    thread={{ conversationId: selected.id, network: selected.network, recipientId: selected.customerId }}
                    resolved={selected.resolved}
                  />
                  <ThreadMenu
                    businessId={id}
                    thread={{ conversationId: selected.id, network: selected.network, recipientId: selected.customerId }}
                    flags={{ unread: selected.unread, answered: selected.answered, closed: selected.resolved }}
                  />
                </div>
              </div>
              <Suspense key={selected.id} fallback={<PaneSkeleton />}>
                <ThreadPane businessId={id} selected={selected} pageId={pageId} igUserId={igUserId} pageToken={pageToken} />
              </Suspense>
            </>
          ) : (
            <div className="ch-vacio">
              <p className="text-xl font-semibold tracking-tight">Elige una conversación</p>
              <p className="max-w-xs text-sm text-ink-muted">Estos mensajes los responde tu equipo.</p>
            </div>
          )}
        </section>
    </div>
  );
}

/** The open conversation's messages, read live from Meta; the list around it is already on screen. */
async function ThreadPane({
  businessId,
  selected,
  pageId,
  igUserId,
  pageToken,
}: {
  businessId: string;
  selected: Row;
  pageId: string;
  igUserId: string | null;
  pageToken: string;
}) {
  // Opening a conversation reads what the customer wrote; a hand-made "unread" mark is left alone.
  const markRead = selected.waiting
    ? prisma.socialThreadState.upsert({
        where: { businessId_conversationId: { businessId, conversationId: selected.id } },
        create: { businessId, conversationId: selected.id, network: selected.network, readAt: new Date() },
        update: { readAt: new Date() },
      })
    : null;
  let messages: InboxMessage[] = [];
  let threadError: string | null = null;
  try {
    messages = await threadMessages({ conversationId: selected.id, pageId, igUserId, pageToken });
  } catch (err) {
    console.error("[social inbox] thread failed", err);
    threadError = friendlyMetaError(err);
  }
  await markRead;
  const lastCustomerAt = [...messages].reverse().find((m) => m.fromCustomer)?.createdAt ?? selected.lastCustomerAt ?? null;
  const windowOpen = !!lastCustomerAt && nowMs() - Date.parse(lastCustomerAt) < REPLY_WINDOW_MS;

  return (
    <>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4 md:px-5">
        {threadError ? <p className="text-sm text-ink-muted">No pudimos traer los mensajes: {threadError}</p> : messages.map((m) => <MessageBubble key={m.id} m={m} />)}
        <ScrollToBottom dep={`${selected.id}:${messages.length}`} />
      </div>
      <div className="p-2 md:px-3.5 md:pb-3.5 md:pt-0">
        <ReplyBox
          key={selected.id}
          businessId={businessId}
          thread={{ conversationId: selected.id, network: selected.network, recipientId: selected.customerId }}
          windowOpen={windowOpen}
        />
      </div>
    </>
  );
}
