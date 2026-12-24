"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { contactLabel } from "@/lib/contactDisplay";
import { ChatAvatar } from "../ChatAvatar";
import type { CrmStage, CrmConversation } from "../CrmBoard";
import { previewIcon, previewText, useListTimeFormatter } from "./crmDisplay";
import { Icon } from "@/components/Icon";

type Filter = "all" | "unread" | "pending" | "human";

const FILTERS: { id: Filter; label: string; hint: string }[] = [
  { id: "all", label: "Todas", hint: "Todas las conversaciones" },
  { id: "unread", label: "Sin leer", hint: "Con mensajes que nadie ha abierto" },
  { id: "pending", label: "Por responder", hint: "El último mensaje es del cliente" },
  { id: "human", label: "Te necesitan", hint: "Chats que atiende una persona o que la IA no pudo leer" },
];

const forHuman = (c: CrmConversation) => !!c.needsHuman || !!c.aiPaused;

export function ConversationList({
  header,
  stages,
  conversations,
  selectedConversationId,
}: {
  /** Business, channel and funnel pickers (on a computer; the phone page has its own header). */
  header?: ReactNode;
  stages: CrmStage[];
  conversations: CrmConversation[];
  selectedConversationId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const formatTime = useListTimeFormatter();
  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);

  const counts = useMemo(
    () => ({
      all: conversations.length,
      unread: conversations.filter((c) => c.unreadCount > 0).length,
      pending: conversations.filter((c) => c.lastMessage?.from === "customer").length,
      human: conversations.filter(forHuman).length,
    }),
    [conversations],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return conversations.filter((c) => {
      if (filter === "unread" && c.unreadCount === 0) return false;
      if (filter === "pending" && c.lastMessage?.from !== "customer") return false;
      if (filter === "human" && !forHuman(c)) return false;
      if (!q) return true;
      return (
        (c.customerName ?? "").toLowerCase().includes(q) ||
        (digits.length >= 3 && c.customerPhone.includes(digits)) ||
        (c.lastMessage?.content ?? "").toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, query]);

  return (
    <>
      <div className="ch-cabeza">
        <div className="hidden gap-2.5 md:grid">
          <h1 className="ch-titulo">Chats</h1>
          {header}
        </div>
        <label className="ch-busca">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="flex-none" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar conversaciones" className="max-md:!text-base" />
        </label>
        <div className="ch-filtros">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" title={f.hint} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className="ch-filtro">
              {f.label}
              {f.id !== "all" && counts[f.id] > 0 && <span className="tabular-nums">{counts[f.id]}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="ch-items">
        {conversations.length === 0 && <p className="p-4 text-center text-sm text-ink-muted">Aún no hay conversaciones.</p>}
        {conversations.length > 0 && visible.length === 0 && (
          <p className="p-4 text-center text-sm text-ink-muted">Ninguna conversación coincide.</p>
        )}
        {visible.map((c) => {
          const stage = stageById.get(c.stageId);
          const isActive = c.id === selectedConversationId;
          const isUnread = c.unreadCount > 0;
          // The customer wrote last and nobody has answered: the row stands out from the answered ones.
          const awaiting = c.lastMessage?.from === "customer";
          const strong = isUnread || awaiting;

          return (
            <Link key={c.id} href={`?conv=${c.id}`} aria-current={isActive ? "true" : undefined} data-on={isActive ? "" : undefined} className="ch-item">
              <ChatAvatar name={c.customerName} phone={c.customerPhone} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className={`min-w-0 flex-1 truncate text-[15px] text-ink ${strong ? "font-bold" : "font-semibold"}`}>{contactLabel(c.customerName, c.customerPhone)}</p>
                  <span className="flex-none text-xs text-ink-muted">{formatTime(c.lastMessageAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <p className={`line-clamp-1 min-w-0 flex-1 break-all text-[13px] ${strong ? "text-ink" : "text-ink-muted"}`}>
                    {previewIcon(c) && <Icon name={previewIcon(c)!} className="mr-1" />}
                    {previewText(c) || "Sin mensajes"}
                  </p>
                  {isUnread && (
                    <span className="flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-accent px-1 text-[12px] font-bold tabular-nums text-accent-ink" aria-label={`${c.unreadCount} sin leer`}>
                      {c.unreadCount > 9 ? "9+" : c.unreadCount}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
                  {stage && <span className="ch-pastilla">{stage.name}</span>}
                  {c.needsHuman ? (
                    <span className="ch-pastilla" data-tono="urgente" title="Llegó algo que la IA no puede leer: revísalo tú">
                      Te necesita
                    </span>
                  ) : c.aiPaused ? (
                    <span className="ch-pastilla" data-tono="persona" title="La IA está pausada en este chat: lo atiende una persona">
                      Lo atiendes tú
                    </span>
                  ) : awaiting ? (
                    <span className="ch-pastilla" data-tono="espera" title="El último mensaje es del cliente">
                      Por responder
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
