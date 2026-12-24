"use client";

import { IconText } from "@/components/Icon";
import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContact } from "@/lib/actions";
import { stageStyle } from "@/lib/crmStages";
import { contactLabel } from "@/lib/contactDisplay";
import { ContactAvatar } from "@/components/ContactAvatar";
import { previewIcon, previewText, useListTimeFormatter } from "./crm/crmDisplay";
import { Icon } from "@/components/Icon";
import type { PipelineOption } from "@/lib/crmPipelines";
import { StagePicker } from "./StagePicker";
import { useStageMove } from "./useStageMove";

export type CrmStage = { id: string; name: string; position: number };

export type CrmConversation = {
  id: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string;
  stageId: string;
  lastMessageAt: string;
  unreadCount: number;
  // Only loaded for the chat list (Conversaciones tab).
  lastMessage?: { content: string; from: "customer" | "ai" | "human"; mediaType: string | null } | null;
  createdAt?: string;
  tags?: string[];
  appointmentAt?: string | null;
  // Who answers: paused = a person took over; needsHuman = something the AI couldn't read.
  aiPaused?: boolean;
  // Messages paused ("Pausar mensajes") or the contact archived: nothing is sent to it on its own.
  messagesPaused?: boolean;
  archived?: boolean;
  needsHuman?: boolean;
};

export function CrmBoard({
  businessId,
  stages,
  conversations,
  pipelines,
  currentPipelineId,
  fill = false,
}: {
  businessId: string;
  stages: CrmStage[];
  conversations: CrmConversation[];
  pipelines: PipelineOption[];
  currentPipelineId: string;
  /** Fill the height of its container (full-screen CRM) instead of a fixed share of the window. */
  fill?: boolean;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  // Optimistic stage per card, so a dropped card lands instantly instead of
  // jumping back until the server refresh arrives.
  const [movedTo, setMovedTo] = useState<Record<string, string>>({});
  const formatTime = useListTimeFormatter();
  const onOptimistic = useCallback((id: string, stageId: string | null) => {
    setMovedTo((prev) => {
      const next = { ...prev };
      if (stageId) next[id] = stageId;
      else delete next[id];
      return next;
    });
  }, []);
  const { move, pending: isPending, overlay } = useStageMove({ businessId, pipelines, currentPipelineId, onOptimistic });
  const moveToStage = (conversationId: string, newStageId: string) => {
    const from = movedTo[conversationId] ?? conversations.find((c) => c.id === conversationId)?.stageId;
    if (from !== newStageId) move(conversationId, newStageId, from);
  };

  const stageOf = (c: CrmConversation) => movedTo[c.id] ?? c.stageId;

  return (
    // Kommo-style board: quiet columns with a coloured rule under each
    // header, cards that show who, when, the last message and tags.
    <>
      <div className={`flex snap-x gap-3 overflow-x-auto ${fill ? "h-full min-h-0 px-3 pb-3 pt-1 md:px-4" : "h-[calc(100dvh-20rem)] min-h-[26rem] pb-2"}`}>
        {stages.map((stage, stageIndex) => {
          const items = conversations.filter((c) => stageOf(c) === stage.id);
          const style = stageStyle(stage.position);
          const isDropTarget = dragOverStageId === stage.id;

          return (
            <section
              key={stage.id}
              aria-label={stage.name}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStageId(stage.id);
              }}
              onDragLeave={() => setDragOverStageId((prev) => (prev === stage.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                const conversationId = e.dataTransfer.getData("text/plain");
                setDragOverStageId(null);
                setDraggingId(null);
                if (conversationId) moveToStage(conversationId, stage.id);
              }}
              className={`flex w-[85vw] max-w-[19rem] flex-none snap-start flex-col rounded-xl transition sm:w-72 md:min-w-[17rem] md:max-w-[27rem] md:flex-1 ${
                isDropTarget ? "bg-accent/10 ring-2 ring-accent/50" : "bg-surface-2/40"
              }`}
            >
              <header className="relative px-3 pt-3 text-center">
                <Link
                  href={`/dashboard/businesses/${businessId}/automatizaciones?receta=seguimiento&etapa=${stage.id}`}
                  title="Automatizar esta etapa: seguimientos, promociones y recordatorios"
                  aria-label={`Automatizar la etapa ${stage.name}`}
                  className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-ink-faint transition hover:bg-surface hover:text-accent"
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M11 1 3 11.5h5L7 19l9-11.5h-5L11 1Z" />
                  </svg>
                </Link>
                <h3 className="truncate text-xs font-bold uppercase tracking-wider text-ink">{stage.name}</h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {items.length} {items.length === 1 ? "contacto" : "contactos"}
                </p>
                <div className={`mt-2.5 h-0.5 rounded-full ${style.dot}`} />
              </header>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
                {/* Kommo's "Lead rápido": a new contact straight into the first column. */}
                {stageIndex === 0 && <QuickLead businessId={businessId} stageId={stage.id} />}
                {items.map((c) => {
                  const preview = previewText(c);
                  const tags = c.tags ?? [];
                  const isUnread = c.unreadCount > 0;
                  return (
                    <article
                      key={c.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", c.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDraggingId(c.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverStageId(null);
                      }}
                      className={`group relative cursor-grab rounded-lg border border-border bg-surface p-3 shadow-sm transition hover:border-accent/50 active:cursor-grabbing ${
                        draggingId === c.id ? "opacity-40" : ""
                      }`}
                    >
                      <div className="flex gap-2.5">
                        <ContactAvatar name={c.customerName} phone={c.customerPhone} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2 pr-6">
                            <Link
                              href={`/dashboard/businesses/${businessId}/conversaciones?conv=${c.id}`}
                              draggable={false}
                              className={`min-w-0 flex-1 truncate text-sm text-ink hover:text-accent ${isUnread ? "font-bold" : "font-semibold"}`}
                            >
                              {contactLabel(c.customerName, c.customerPhone)}
                            </Link>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-faint">
                            <span>{formatTime(c.lastMessageAt)}</span>
                            {isUnread && (
                              <span className="fl-mono flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-ink">
                                {c.unreadCount > 9 ? "9+" : c.unreadCount}
                              </span>
                            )}
                            {c.appointmentAt && <span title="Tiene cita agendada"><IconText text="📅" /></span>}
                          </p>
                          {preview && (
                            <p className="mt-1 line-clamp-2 break-words text-xs text-ink-muted">
                              {previewIcon(c) && <Icon name={previewIcon(c)!} className="mr-1" />}
                              {preview}
                            </p>
                          )}
                          {tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {tags.slice(0, 2).map((t) => (
                                <span key={t} className="max-w-full truncate rounded border border-border px-1.5 py-0.5 text-[11px] text-ink-muted">
                                  {t}
                                </span>
                              ))}
                              {tags.length > 2 && (
                                <span className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink-faint">+{tags.length - 2}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      {/* Moving without drag & drop (phones, keyboards) and to another embudo. */}
                      <StagePicker
                        pipelines={pipelines}
                        currentStageId={stageOf(c)}
                        onPick={(stageId) => moveToStage(c.id, stageId)}
                        disabled={isPending}
                        title={`Mover ${contactLabel(c.customerName, c.customerPhone)} a otra etapa o embudo`}
                        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-ink-faint transition hover:bg-surface-2 hover:text-ink md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M7 7h11l-3-3M17 17H6l3 3" />
                        </svg>
                      </StagePicker>
                    </article>
                  );
                })}

                {items.length === 0 && (
                  <p className="rounded-lg border border-dashed border-border px-2 py-6 text-center text-xs text-ink-faint">
                    {isDropTarget ? "Suelta aquí" : "Arrastra contactos aquí"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {overlay}
    </>
  );
}

/** The dashed "Lead rápido" card: name and WhatsApp number, Enter to add. */
function QuickLead({ businessId, stageId }: { businessId: string; stageId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await createContact(businessId, { phone, name, stageId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setName("");
      setPhone("");
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-lg border border-dashed border-border-strong px-3 py-4 text-center text-sm font-medium text-ink-muted transition hover:border-accent hover:text-ink"
      >
        Lead rápido
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-accent/50 bg-surface p-3">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" aria-label="Nombre del lead" maxLength={120} className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-accent" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp (con indicativo)" aria-label="WhatsApp del lead" inputMode="tel" className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-accent" />
      {error && <p className="text-xs text-error">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink">
          Cancelar
        </button>
        <button type="submit" disabled={pending || !phone.trim()} className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60">
          {pending ? "Agregando…" : "Agregar"}
        </button>
      </div>
    </form>
  );
}
