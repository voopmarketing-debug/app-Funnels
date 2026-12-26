import { IconText } from "@/components/Icon";
import Link from "next/link";
import { ManualMessageForm } from "./conversations/[conversationId]/ManualMessageForm";
import { AiPauseButton, HumanAttentionBanner } from "./conversations/[conversationId]/AiPauseButton";
import { MessageScrollArea } from "./MessageScrollArea";
import { contactLabel, formatPhone } from "@/lib/contactDisplay";
import { ChatAvatar } from "./ChatAvatar";
import { FichaButton } from "./FichaButton";
import { Robot } from "./ConnectionScenes";
import { ReplyButton } from "./ReplyButton";
import { ImageLightbox } from "./ImageLightbox";
import { ErrorChip } from "./ErrorChip";
import { RetryReplyButton } from "./RetryReplyButton";

// This renders server-side, where the runtime clock is UTC (Vercel), not
// Bogotá — toLocaleTimeString() without a timeZone silently used that UTC
// offset, showing every message ~5h ahead of when it actually happened.
function formatMessageTime(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

// "2026-10-01" in Bogotá — what decides which day separator a message falls under.
function bogotaDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(date);
}

function dayLabel(date: Date, todayKey: string, yesterdayKey: string): string {
  const key = bogotaDayKey(date);
  if (key === todayKey) return "Hoy";
  if (key === yesterdayKey) return "Ayer";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

// Consecutive messages from the same sender within this gap read as one
// "turn": the sender's name and avatar show once, at the top of the turn.
const GROUP_GAP_MS = 5 * 60 * 1000;

type Sender = "customer" | "ai" | "human";

function senderOf(message: { role: "AGENT" | "CUSTOMER"; sentByHuman: boolean }): Sender {
  if (message.role === "CUSTOMER") return "customer";
  return message.sentByHuman ? "human" : "ai";
}

type ThreadMessage = {
  id: string;
  role: "AGENT" | "CUSTOMER";
  content: string;
  sentByHuman: boolean;
  createdAt: Date;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaFilename?: string | null;
  deliveryStatus?: string | null;
  deliveryError?: string | null;
  whatsappMsgId?: string | null;
  replyToWhatsappId?: string | null;
};

/** What a quoted message looks like in a reply: its text, or the kind of attachment. */
function quotePreview(m: ThreadMessage): string {
  const text = m.content.startsWith("[") && m.mediaUrl ? "" : m.content.trim();
  if (text) return text.length > 140 ? `${text.slice(0, 140)}…` : text;
  return { image: "Foto", audio: "Audio", video: "Video", document: "Documento" }[m.mediaType ?? ""] ?? "Mensaje";
}

// The stored notice is "[ERROR INTERNO - IA|WHATSAPP] <raw error>" — this
// turns the common causes into something the business owner can act on.
// What WhatsApp's failure codes mean, in plain words (the raw text stays under "Ver más").
function deliveryErrorText(error: string | null | undefined): string {
  const e = error ?? "";
  if (/131047|re-?engagement|24 ?h/i.test(e)) return "Pasaron más de 24 h desde el último mensaje del cliente. Envíale una plantilla para reabrir el chat.";
  if (/131026|undeliverable|not a valid/i.test(e))
    return "No se puede enviar el mensaje. Es posible que el destinatario deba aceptar las nuevas condiciones de WhatsApp, actualizar WhatsApp o registrar su número de teléfono. Vuelve a intentarlo más tarde.";
  if (/131049|ecosystem/i.test(e)) return "WhatsApp no entregó este mensaje de marketing para cuidar la experiencia del contacto. Inténtalo de nuevo más tarde.";
  if (/130429|rate.?limit|131056/i.test(e)) return "Se enviaron demasiados mensajes seguidos. Espera un momento e inténtalo de nuevo.";
  if (/131030|allowed list/i.test(e)) return "Este número no está autorizado para recibir mensajes todavía.";
  return "No se pudo entregar este mensaje.";
}

function errorReason(content: string): string | null {
  if (/credit balance|billing/i.test(content)) return "Motivo: se acabó el saldo de Anthropic (la IA). Recarga y toca «Reintentar».";
  if (/authentication_error|invalid x-api-key|API key/i.test(content)) return "Motivo: la clave de la IA (Anthropic) no es válida.";
  if (/overloaded|529|rate_limit/i.test(content)) return "Motivo: la IA estaba saturada en ese momento.";
  if (/ERROR INTERNO - WHATSAPP/.test(content)) return "Motivo: WhatsApp rechazó el envío de la respuesta.";
  return null;
}

// WhatsApp-style ticks on our outbound messages, from Meta's delivery
// receipts — so "did the customer actually get it?" is visible at a glance,
// and an undelivered reply shows why instead of silently looking sent.
function DeliveryTicks({ status }: { status?: string | null }) {
  if (status === "failed") return <span className="font-bold text-error" title="No entregado"><IconText text="⚠" /></span>;
  if (status === "read") return <span className="font-bold text-[var(--ch-leido)]" title="Leído">✓✓</span>;
  if (status === "delivered") return <span title="Entregado">✓✓</span>;
  if (status === "sent") return <span title="Enviado">✓</span>;
  return null;
}

// The message thread + composer for one WhatsApp conversation — shared by
// the standalone /conversations/[conversationId] page and the "Conversaciones"
// split view in the CRM (right-hand pane, WhatsApp-Web style). Both callers
// already have the conversation + business fetched, so this is pure render.
export function ConversationThread({
  businessId,
  conversationId,
  customerName,
  customerPhone,
  aiPaused,
  needsHuman = false,
  messages,
  templates,
  windowOpen,
  mobileBackHref,
}: {
  businessId: string;
  conversationId: string;
  customerName: string | null;
  customerPhone: string;
  aiPaused: boolean;
  // The customer sent something the AI couldn't read (Conversation.needsHumanAt).
  needsHuman?: boolean;
  messages: ThreadMessage[];
  templates: { id: string; name: string; bodyText: string }[];
  windowOpen: boolean;
  // The ‹ on a phone that goes back to the conversation list: the split view
  // (ConversationSplitView.tsx) shows either the list or the thread, and the
  // standalone /conversations/[conversationId] page (opened from a
  // notification) has no other way back.
  mobileBackHref?: string;
}) {
  const label = contactLabel(customerName, customerPhone);
  const phoneLabel = formatPhone(customerPhone);
  const byWaId = new Map(messages.filter((m) => m.whatsappMsgId).map((m) => [m.whatsappMsgId!, m]));
  const now = new Date();
  const todayKey = bogotaDayKey(now);
  const yesterdayKey = bogotaDayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  // When Meta's 24h free-form window closes — the composer counts down to it.
  const lastCustomerMessage = messages.findLast((m) => m.role === "CUSTOMER");
  const windowExpiresAt = lastCustomerMessage
    ? new Date(lastCustomerMessage.createdAt.getTime() + 24 * 60 * 60 * 1000).toISOString()
    : null;

  return (
    <div className="ch-chat min-h-0" data-zona-archivos="Suelta aquí para enviarlo a este cliente">
      <div className="ch-cabecera flex-none">
      <div className="ch-barra">
        {mobileBackHref && (
          <Link
            href={mobileBackHref}
            aria-label="Volver a las conversaciones"
            className="-ml-1 flex h-11 w-8 flex-none items-center justify-center text-3xl leading-none text-ink md:hidden"
          >
            ‹
          </Link>
        )}
        <div className="hidden md:block">
          <ChatAvatar name={customerName} phone={customerPhone} />
        </div>
        <div className="min-w-0 flex-1 basis-32">
          <h2 className="truncate text-lg font-semibold leading-tight tracking-tight md:text-xl">{label}</h2>
          {label !== phoneLabel && <p className="truncate text-xs tabular-nums text-ink-muted">{phoneLabel}</p>}
        </div>
        {/* Who answers: plainly worded, and on a phone on its own full-width row. */}
        <div className="ch-quien">
          <AiPauseButton businessId={businessId} conversationId={conversationId} aiPaused={aiPaused} />
        </div>
        <FichaButton conversationId={conversationId} />
      </div>
      </div>

      <HumanAttentionBanner businessId={businessId} conversationId={conversationId} aiPaused={aiPaused} needsHuman={needsHuman} />

      <MessageScrollArea messageCount={messages.length}>
        {messages.map((message, index) => {
          const prev = index > 0 ? messages[index - 1] : null;
          const showDay = !prev || bogotaDayKey(prev.createdAt) !== bogotaDayKey(message.createdAt);
          const daySeparator = showDay && (
            <div className="flex justify-center py-2 [&>span]:inline-block">
              <span className="text-[13px] font-medium text-ink-muted first-letter:uppercase">
                {dayLabel(message.createdAt, todayKey, yesterdayKey)}
              </span>
            </div>
          );
          const isError = message.content.startsWith("[ERROR INTERNO");

          if (isError) {
            // A plain-language notice first — the raw API error is only
            // useful for debugging, so it's tucked away (and wrapped, so a
            // long JSON line can't push the chat wider than the screen).
            const reason = errorReason(message.content);
            return (
              <div key={message.id} className="space-y-2">
                {daySeparator}
                <div className="flex items-center justify-center gap-2 text-xs text-ink-faint">
                  <ErrorChip label="La IA no respondió" text={reason ?? "La IA no pudo responder este mensaje."} detail={message.content}>
                    {index === messages.length - 1 && <RetryReplyButton businessId={businessId} conversationId={conversationId} />}
                  </ErrorChip>
                  <span>{formatMessageTime(message.createdAt)}</span>
                </div>
              </div>
            );
          }

          const sender = senderOf(message);
          const isOutbound = sender !== "customer";
          const startsTurn =
            showDay ||
            !prev ||
            prev.content.startsWith("[ERROR INTERNO") ||
            senderOf(prev) !== sender ||
            message.createdAt.getTime() - prev.createdAt.getTime() > GROUP_GAP_MS;
          const next = messages[index + 1];
          const endsTurn =
            !next ||
            next.content.startsWith("[ERROR INTERNO") ||
            senderOf(next) !== sender ||
            bogotaDayKey(next.createdAt) !== bogotaDayKey(message.createdAt) ||
            next.createdAt.getTime() - message.createdAt.getTime() > GROUP_GAP_MS;
          const hasMedia = !!message.mediaUrl;
          // Inbound media with no real caption gets a bracketed placeholder
          // (e.g. "[Imagen]") so the AI's text-only history still reads
          // naturally — but once we're rendering the actual attachment, that
          // placeholder is redundant and gets hidden here.
          const isPlaceholderCaption = hasMedia && /^\[.*\]$/.test(message.content);
          const senderName = { customer: label, ai: "Agente IA", human: "Tu equipo" }[sender];
          const failed = message.deliveryStatus === "failed";
          const quoted = message.replyToWhatsappId ? byWaId.get(message.replyToWhatsappId) : undefined;

          return (
            <div key={message.id} className={startsTurn ? "space-y-2 pt-2 first:pt-0" : ""}>
              {daySeparator}
              <div className={`group/msg flex items-end gap-2.5 ${isOutbound ? "flex-row-reverse" : ""}`}>
                {/* The robot closes each of the AI's turns; on a phone colour, side and name already say who's talking. */}
                {isOutbound && (
                  <div className="ch-robot hidden w-8 flex-none md:block">{sender === "ai" && endsTurn && <Robot />}</div>
                )}
                <div className="ch-globo" data-de={sender} data-primero={startsTurn ? "" : undefined}>
                  {quoted && (
                    <div className="mb-1.5 rounded-lg bg-background px-2.5 py-1.5 text-xs">
                      <p className="font-semibold text-ink-muted">
                        {{ customer: label, ai: "Agente IA", human: "Tu equipo" }[senderOf(quoted)]}
                      </p>
                      <p className="line-clamp-2 break-words text-ink-muted">{quotePreview(quoted)}</p>
                    </div>
                  )}
                  {hasMedia && (
                    <MediaPreview url={message.mediaUrl!} type={message.mediaType ?? null} filename={message.mediaFilename ?? null} />
                  )}
                  {message.content.startsWith("[No se puede leer:") ? (
                    <p className="flex gap-1.5 text-sm italic text-ink-muted">
                      <span aria-hidden="true" className="not-italic"><IconText text="🔒" /></span>
                      {message.content.slice("[No se puede leer:".length).replace(/\]$/, "").trim()}
                    </p>
                  ) : (!hasMedia || !isPlaceholderCaption) && message.content && (
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-ink-faint">
                    {isOutbound && <span>{senderName} ·</span>}
                    {failed && <ErrorChip text={deliveryErrorText(message.deliveryError)} detail={message.deliveryError} />}
                    {formatMessageTime(message.createdAt)}
                    {isOutbound && !failed && <DeliveryTicks status={message.deliveryStatus} />}
                  </p>
                </div>
                {message.whatsappMsgId && !failed && (
                  <ReplyButton target={{ id: message.whatsappMsgId, who: senderName, text: quotePreview(message) }} />
                )}
              </div>
            </div>
          );
        })}

        {messages.length === 0 && (
          <p className="text-center text-sm text-ink-muted">Aún no hay mensajes en esta conversación.</p>
        )}
      </MessageScrollArea>

      <ManualMessageForm
        businessId={businessId}
        conversationId={conversationId}
        windowOpen={windowOpen}
        windowExpiresAt={windowExpiresAt}
        recipientLabel={label}
        templates={templates}
      />
    </div>
  );
}

function MediaPreview({ url, type, filename }: { url: string; type: string | null; filename: string | null }) {
  if (type === "image") {
    return <ImageLightbox url={url} alt={filename ?? "Imagen adjunta"} />;
  }
  if (type === "audio") {
    return <audio controls src={url} className="mb-1.5 w-56 max-w-full" />;
  }
  if (type === "video") {
    return <video controls src={url} className="mb-1.5 max-h-64 w-full rounded-lg" />;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mb-1.5 flex items-center gap-2 rounded-lg border border-border/60 bg-background/40 px-2.5 py-2 text-xs underline"
    >
      <IconText text={`📄 ${filename ?? "Documento"}`} />
    </a>
  );
}
