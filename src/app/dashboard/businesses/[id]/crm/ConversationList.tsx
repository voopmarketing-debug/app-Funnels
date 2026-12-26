"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { contactLabel } from "@/lib/contactDisplay";
import { ContactAvatar } from "@/components/ContactAvatar";
import { SearchGlyph } from "../conversaciones/ChannelSwitch";
import { ListPicker, PickerArrow } from "../conversaciones/ListPicker";
import type { CrmConversation } from "../CrmBoard";
import { previewIcon, previewText, useListTimeFormatter } from "./crmDisplay";
import { Icon } from "@/components/Icon";

type Filter = "all" | "unread" | "pending" | "human";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "pending", label: "Por responder" },
  { id: "human", label: "Te necesitan" },
  { id: "unread", label: "Sin leer" },
];

const forHuman = (c: CrmConversation) => !!c.needsHuman || !!c.aiPaused;

/**
 * The circle of a row: how many messages nobody has opened (a dot when they were opened but not answered).
 * Coral = a person has to answer; lime = the rest.
 */
function mark(c: CrmConversation): { tone: "coral" | "lima"; text: string; label: string } | null {
  // The customer wrote last and nobody has answered.
  const awaiting = c.lastMessage?.from === "customer";
  const urgent = !!c.needsHuman || (!!c.aiPaused && awaiting);
  if (!urgent && !awaiting && c.unreadCount === 0) return null;
  const state = urgent ? "Te necesita" : awaiting ? "Por responder" : "Sin leer";
  return {
    tone: urgent ? "coral" : "lima",
    text: c.unreadCount > 9 ? "9+" : c.unreadCount > 0 ? String(c.unreadCount) : "",
    label: c.unreadCount > 0 ? `${state}: ${c.unreadCount} sin leer` : state,
  };
}

export function ConversationList({
  channels,
  heading,
  conversations,
  selectedConversationId,
}: {
  /** The strip with the channels, and the title with the agent (see ChannelSwitch.tsx). */
  channels: ReactNode;
  heading: ReactNode;
  conversations: CrmConversation[];
  selectedConversationId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const formatTime = useListTimeFormatter();
  const funnel = useSearchParams().get("pipeline");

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
      {channels}
      <div className="ch-cabeza">
        {heading}
        <div className="ch-busca">
          <SearchGlyph />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar conversaciones" className="max-md:!text-base" />
          <ListPicker
            label="Qué chats ver"
            value={filter}
            options={FILTERS.map((f) => ({ value: f.id, label: `${f.label} (${counts[f.id]})` }))}
            onPick={(v) => setFilter(v as Filter)}
            className="ch-ver"
          >
            <span>{FILTERS.find((f) => f.id === filter)!.label}</span>
            <PickerArrow />
          </ListPicker>
        </div>
      </div>

      <div className="ch-items">
        {conversations.length === 0 && <p className="p-4 text-center text-sm text-ink-muted">Aún no hay chats.</p>}
        {conversations.length > 0 && visible.length === 0 && (
          <p className="p-4 text-center text-sm text-ink-muted">Ningún chat coincide.</p>
        )}
        {visible.map((c) => {
          const isActive = c.id === selectedConversationId;
          const badge = mark(c);

          return (
            <Link key={c.id} href={`?${funnel ? `pipeline=${funnel}&` : ""}conv=${c.id}`} aria-current={isActive ? "true" : undefined} data-on={isActive ? "" : undefined} className="ch-item">
              <ContactAvatar name={c.customerName} phone={c.customerPhone} className="!h-[2.6rem] !w-[2.6rem] !text-base" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className={`min-w-0 flex-1 truncate text-[15px] text-ink ${badge ? "font-bold" : "font-semibold"}`}>{contactLabel(c.customerName, c.customerPhone)}</p>
                  <span className="flex-none text-xs text-ink-muted">{formatTime(c.lastMessageAt)}</span>
                </div>
                <div className="mt-0.5 flex min-h-[1.35rem] items-center gap-2">
                  <p className={`line-clamp-1 min-w-0 flex-1 break-all text-[13px] ${badge ? "text-ink" : "text-ink-muted"}`}>
                    {previewIcon(c) && <Icon name={previewIcon(c)!} className="mr-1" />}
                    {previewText(c) || "Sin mensajes"}
                  </p>
                  {badge && (
                    <span className="ch-num" data-tono={badge.tone} role="img" aria-label={badge.label} title={badge.label}>
                      {badge.text}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
