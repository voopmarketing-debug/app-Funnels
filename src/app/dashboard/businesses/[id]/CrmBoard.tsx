"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContact } from "@/lib/actions";
import { isWonStage } from "@/lib/crmStages";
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
  // The stage whose "+" is open.
  const [addingTo, setAddingTo] = useState<string | null>(null);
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
    // Each stage is a light card as tall as its contacts; the one where the sale is closed is lime. The whole height
    // of the column takes a dropped card, even below the last one.
    <>
      <div className={`crm-tablero ${fill ? "h-full px-3 pb-3 md:px-5 md:pb-4" : "h-[calc(100dvh-20rem)] min-h-[26rem] pb-2"}`}>
        {stages.map((stage) => {
          const items = conversations.filter((c) => stageOf(c) === stage.id);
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
              data-soltar={isDropTarget || undefined}
              data-vacia={(items.length === 0 && addingTo !== stage.id) || undefined}
              className="crm-col"
            >
              <div className={`crm-col-c ${isWonStage(stage.name) ? "pn-lima" : "pn-gris"}`}>
              <header className="crm-col-h">
                <h3 title={stage.name}>{stage.name}</h3>
                <b aria-label={`${items.length} ${items.length === 1 ? "contacto" : "contactos"}`}>{items.length}</b>
                <Link
                  href={`/dashboard/businesses/${businessId}/automatizaciones?receta=seguimiento&etapa=${stage.id}`}
                  title="Automatizar esta etapa: seguimientos, promociones y recordatorios"
                  aria-label={`Automatizar la etapa ${stage.name}`}
                >
                  <Icon name="bolt" size={15} />
                </Link>
                <button
                  type="button"
                  onClick={() => setAddingTo((prev) => (prev === stage.id ? null : stage.id))}
                  aria-expanded={addingTo === stage.id}
                  title="Agregar un contacto a esta etapa"
                  aria-label={`Agregar un contacto a ${stage.name}`}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </header>

              <div className="crm-col-l">
                {addingTo === stage.id && <QuickLead businessId={businessId} stageId={stage.id} onClose={() => setAddingTo(null)} />}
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
                      data-moviendo={draggingId === c.id || undefined}
                      title={tags.length > 0 ? `Etiquetas: ${tags.join(", ")}` : undefined}
                      className="crm-carta"
                    >
                      <div className="crm-carta-f">
                        <ContactAvatar name={c.customerName} phone={c.customerPhone} size="sm" className="crm-carta-a" />
                        <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${c.id}`} draggable={false} className="crm-carta-n">
                          {contactLabel(c.customerName, c.customerPhone)}
                        </Link>
                        <span className="crm-carta-t">{shortStamp(formatTime(c.lastMessageAt))}</span>
                      </div>
                      {/* The last message across the whole card, or the tags when there is none yet. */}
                      <div className="crm-carta-f" data-abajo="">
                        <p className="crm-carta-m">
                          {previewIcon(c) && <Icon name={previewIcon(c)!} className="mr-1" />}
                          {preview || tags.join(", ") || (c.appointmentAt ? "Con cita" : "Sin mensajes")}
                        </p>
                        {c.appointmentAt && (
                          <span role="img" aria-label="Con cita" title="Con cita" className="crm-carta-c">
                            <Icon name="calendar" size={15} />
                          </span>
                        )}
                        {isUnread && (
                          <span className="crm-carta-s" aria-label={`${c.unreadCount} sin leer`}>
                            {c.unreadCount > 9 ? "9+" : c.unreadCount}
                          </span>
                        )}
                      {/* Moving without drag & drop (phones, keyboards) and to another embudo. */}
                      <StagePicker
                        pipelines={pipelines}
                        currentStageId={stageOf(c)}
                        onPick={(stageId) => moveToStage(c.id, stageId)}
                        disabled={isPending}
                        title={`Mover ${contactLabel(c.customerName, c.customerPhone)} a otra etapa o embudo`}
                        className="crm-mover"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M7 7h11l-3-3M17 17H6l3 3" />
                        </svg>
                      </StagePicker>
                      </div>
                    </article>
                  );
                })}

                {items.length === 0 && addingTo !== stage.id && (
                  <p className="crm-hueco">
                    {isDropTarget ? "Suelta aquí" : "Arrastra contactos aquí"}
                  </p>
                )}
              </div>
              </div>
            </section>
          );
        })}
      </div>
      {overlay}
    </>
  );
}

/** "12:27 p. m." and "12 de dic" in fewer letters, so a narrow card leaves the room to the name. */
const shortStamp = (t: string) => t.replace(/\s*([ap])\.\s*m\.$/, " $1m").replace(" de ", " ");

/** The "+" of a stage: name and WhatsApp number, Enter to add. */
function QuickLead({ businessId, stageId, onClose }: { businessId: string; stageId: string; onClose: () => void }) {
  const router = useRouter();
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
      onClose();
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} className="flex-none space-y-2 rounded-[0.9rem] bg-white p-2.5">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" aria-label="Nombre del contacto" maxLength={120} className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-accent" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp (con indicativo)" aria-label="WhatsApp del contacto" inputMode="tel" className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-accent" />
      {error && <p className="text-xs text-error">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink">
          Cancelar
        </button>
        <button type="submit" disabled={pending || !phone.trim()} className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60">
          {pending ? "Agregando…" : "Agregar"}
        </button>
      </div>
    </form>
  );
}
