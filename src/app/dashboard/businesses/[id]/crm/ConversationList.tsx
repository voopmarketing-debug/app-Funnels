"use client";

import { IconText } from "@/components/Icon";
import Link from "next/link";
import { useMemo, useState } from "react";
import { stageStyle } from "@/lib/crmStages";
import { contactLabel } from "@/lib/contactDisplay";
import { ContactAvatar } from "@/components/ContactAvatar";
import type { CrmStage, CrmConversation } from "../CrmBoard";
import { previewIcon, previewText, useListTimeFormatter } from "./crmDisplay";
import { Icon } from "@/components/Icon";

type Filter = "all" | "unread" | "pending" | "human";

const FILTERS: { id: Filter; label: string; hint: string }[] = [
  { id: "all", label: "Todas", hint: "Todas las conversaciones" },
  { id: "unread", label: "No leídas", hint: "Con mensajes que nadie ha abierto" },
  { id: "pending", label: "Sin respuesta", hint: "El último mensaje es del cliente" },
  { id: "human", label: "🙋 Para ti", hint: "Chats que atiende una persona o que la IA no pudo leer" },
];

const forHuman = (c: CrmConversation) => !!c.needsHuman || !!c.aiPaused;

export function ConversationList({
  stages,
  conversations,
  selectedConversationId,
}: {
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-border p-2.5">
        <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 focus-within:border-accent/60">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4 flex-none text-ink-faint" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar conversación"
            aria-label="Buscar conversaciones"
            className="h-9 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint md:text-sm"
          />
        </label>
        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                title={f.hint}
                onClick={() => setFilter(f.id)}
                aria-pressed={active}
                className="fl-chip flex flex-none items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium sm:py-1"
              >
                <IconText text={f.label} />
                {f.id !== "all" && counts[f.id] > 0 && (
                  <span className={`fl-mono text-[12px] ${active ? "text-accent" : "text-ink-faint"}`}>{counts[f.id]}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.length === 0 && <p className="p-4 text-center text-xs text-ink-muted">Aún no hay conversaciones.</p>}
        {conversations.length > 0 && visible.length === 0 && (
          <p className="p-4 text-center text-xs text-ink-muted">Ninguna conversación coincide.</p>
        )}
        {visible.map((c) => {
          const stage = stageById.get(c.stageId);
          const style = stage ? stageStyle(stage.position) : null;
          const isActive = c.id === selectedConversationId;
          const isUnread = c.unreadCount > 0;
          // The customer wrote last and nobody has answered: the row stands out (darker ground and an amber bar) from the answered ones.
          const awaiting = c.lastMessage?.from === "customer";
          const preview = previewText(c);

          return (
            <Link
              key={c.id}
              href={`?conv=${c.id}`}
              aria-current={isActive ? "true" : undefined}
              className={`relative flex gap-3 border-b border-border/70 px-3 py-2.5 transition ${
                isActive ? "bg-accent/10" : awaiting ? "bg-ink/[0.07] hover:bg-ink/[0.1]" : "hover:bg-surface-2"
              }`}
            >
              {isActive && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
              {awaiting && !isActive && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-[var(--status-warn)]" />}
              <ContactAvatar name={c.customerName} phone={c.customerPhone} size="lg" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className={`min-w-0 flex-1 truncate text-sm ${isUnread || awaiting ? "font-bold text-ink" : "font-semibold text-ink-muted"}`}>
                    {contactLabel(c.customerName, c.customerPhone)}
                  </p>
                  <span className={`flex-none text-[13px] ${isUnread ? "font-semibold text-accent" : "text-ink-faint"}`}>
                    {formatTime(c.lastMessageAt)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className={`line-clamp-1 min-w-0 flex-1 break-all text-xs ${isUnread || awaiting ? "text-ink" : "text-ink-muted"}`}>
                    {previewIcon(c) && <Icon name={previewIcon(c)!} className="mr-1" />}
                    {preview || "Sin mensajes"}
                  </p>
                  {isUnread && (
                    <span className="fl-mono flex h-[18px] min-w-[18px] flex-none items-center justify-center rounded-full bg-accent px-1 text-[12px] font-bold text-accent-ink">
                      {c.unreadCount > 9 ? "9+" : c.unreadCount}
                    </span>
                  )}
                </div>
                {(stage || forHuman(c)) && (
                  <div className="mt-1 flex min-w-0 items-center gap-1.5">
                    {stage && (
                      <p className="flex min-w-0 items-center gap-1.5 text-[12px] uppercase tracking-wide text-ink-faint">
                        {style && <span className={`h-1.5 w-1.5 flex-none rounded-full ${style.dot}`} />}
                        <span className="truncate">{stage.name}</span>
                      </p>
                    )}
                    {c.needsHuman ? (
                      <span
                        title="Llegó algo que la IA no puede leer: revísalo tú"
                        className="ml-auto flex-none rounded-full bg-[#fab219]/20 px-1.5 py-px text-[11px] font-semibold text-[var(--status-warn)]"
                      >
                        <IconText text="🙋 Revisar" />
                      </span>
                    ) : c.aiPaused ? (
                      <span
                        title="La IA está pausada en este chat: lo atiende una persona"
                        className="ml-auto flex-none rounded-full border border-border px-1.5 py-px text-[11px] font-semibold text-ink-muted"
                      >
                        <IconText text="🙋 Humano" />
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
