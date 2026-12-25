"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateContactInfo, updateConversationDetails } from "@/lib/actions";
import { appointmentLabel } from "@/lib/appointmentLabel";
import { contactLabel, formatPhone, isBsuid } from "@/lib/contactDisplay";
import { locateStage, type PipelineOption } from "@/lib/crmPipelines";
import { ChatAvatar } from "./ChatAvatar";
import { Robot } from "./ConnectionScenes";
import { LeadSalesSection } from "./LeadSalesSection";
import { StageSelector } from "./conversations/[conversationId]/StageSelector";
import { setDrawer, useFicha } from "./fichaState";

const TAG_SUGGESTIONS = ["Lead calificado", "Cliente potencial", "Cotización enviada", "Urgente"];

function toLocalInputValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const noopSubscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "America/Bogota";

function Saved({ show }: { show: boolean }) {
  return (
    <span role="status" className="font-semibold text-accent">
      {show ? "Guardado" : ""}
    </span>
  );
}

type SaveState = { field: string; error?: string } | null;

// The client's board next to the conversation: stage, appointment, purchases, contact data, notes and tags, one tile
// each. Every field saves on its own as soon as it changes, no separate "save all" step.
export function LeadDetailPanel({
  businessId,
  conversationId,
  customerPhone,
  customerName,
  customerEmail,
  tags,
  notes,
  appointmentAt,
  appointmentNote,
  stageId,
  pipelines,
  messageCount,
}: {
  businessId: string;
  conversationId: string;
  customerPhone: string;
  customerName: string | null;
  customerEmail: string | null;
  tags: string[];
  notes: string | null;
  appointmentAt: Date | null;
  appointmentNote: string | null;
  stageId: string;
  pipelines: PipelineOption[];
  messageCount: number;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { fixed, drawer } = useFicha(conversationId);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [tagList, setTagList] = useState(tags);
  const [tagInput, setTagInput] = useState("");
  const [notesValue, setNotesValue] = useState(notes ?? "");
  const [nameValue, setNameValue] = useState(customerName ?? "");
  const [emailValue, setEmailValue] = useState(customerEmail ?? "");
  // The two half tiles grow to the full width while one of them is being edited.
  const [editing, setEditing] = useState<"notes" | "tags" | null>(null);
  const [saved, setSaved] = useState<SaveState>(null);

  useEffect(() => {
    if (!drawer) return;
    closeRef.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => {
      // A window on top (registrar venta, el menú de etapas) handles its own Escape.
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setDrawer(null);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [drawer]);

  function flashSaved(field: string) {
    setSaved({ field });
    setTimeout(() => setSaved((prev) => (prev?.field === field && !prev.error ? null : prev)), 1600);
  }

  function save(field: string, run: () => Promise<unknown>, undo?: () => void) {
    setSaved(null);
    startTransition(async () => {
      try {
        await run();
        flashSaved(field);
      } catch (err) {
        undo?.();
        setSaved({ field, error: err instanceof Error && err.message.length < 140 ? err.message : "No se pudo guardar. Inténtalo de nuevo." });
      }
    });
  }

  function saveTags(next: string[]) {
    const before = tagList;
    setTagList(next);
    save("tags", () => updateConversationDetails(businessId, conversationId, { tags: next }), () => setTagList(before));
  }

  function addTag(tag: string) {
    const clean = tag.trim().replace(/^#+/, "").trim();
    setTagInput("");
    if (clean && !tagList.includes(clean)) saveTags([...tagList, clean]);
  }

  // Saved on blur, like notes. The name also shows in the chat header and
  // the conversation list, so those re-render right after it changes.
  function saveContact(field: "name" | "email") {
    const value = field === "name" ? nameValue.trim() : emailValue.trim();
    if (value === ((field === "name" ? customerName : customerEmail) ?? "")) return;
    save("contact", async () => {
      await updateContactInfo(businessId, conversationId, field === "name" ? { name: value } : { email: value });
      router.refresh();
    });
  }

  function saveNotes() {
    setEditing(null);
    if (notesValue === (notes ?? "")) return;
    save("notes", async () => {
      await updateConversationDetails(businessId, conversationId, { notes: notesValue || null });
      router.refresh();
    });
  }

  const at = locateStage(pipelines, stageId);
  const step = at ? at.pipeline.stages.findIndex((s) => s.id === stageId) : -1;
  const wide = editing ? true : undefined;
  const errorOf = (field: string) => (saved?.field === field && saved.error ? <p role="alert" className="mt-1.5 text-[13px] text-error">{saved.error}</p> : null);
  const isSaved = (field: string) => saved?.field === field && !saved.error;

  return (
    <>
      <div className="ch-fondo" data-cajon={drawer ? "1" : "0"} onClick={() => setDrawer(null)} aria-hidden="true" />
      <aside className="ch-ficha" data-fija={fixed ? "1" : "0"} data-cajon={drawer ? "1" : "0"} aria-label="Ficha del cliente">
        <div className="ch-tablero">
          <div className="ch-ficha-cabeza">
            <ChatAvatar name={nameValue || customerName} phone={customerPhone} />
            <p className="ch-grande min-w-0 flex-1 truncate">{contactLabel(nameValue || customerName, customerPhone)}</p>
            <button ref={closeRef} type="button" className="ch-boton" data-tono="suave" onClick={() => setDrawer(null)}>
              Volver al chat
            </button>
          </div>

          <section className="ch-dato" data-ancho aria-label="Etapa">
            <h3>
              <span>{at ? `Etapa: paso ${step + 1} de ${at.pipeline.stages.length}` : "Etapa"}</span>
              {at && pipelines.length > 1 && <span className="min-w-0 truncate">{at.pipeline.name}</span>}
            </h3>
            <StageSelector businessId={businessId} conversationId={conversationId} stageId={stageId} pipelines={pipelines} />
            {at && (
              <div className="ch-pasos" aria-hidden="true">
                {at.pipeline.stages.map((s, i) => (
                  <i key={s.id} data-on={i <= step ? "" : undefined} />
                ))}
              </div>
            )}
          </section>

          <AppointmentTile
            at={appointmentAt}
            note={appointmentNote}
            pending={pending}
            error={errorOf("appointment")}
            onSave={(value, note, done) =>
              save("appointment", async () => {
                await updateConversationDetails(businessId, conversationId, { appointmentAt: value, appointmentNote: note });
                router.refresh();
                done();
              })
            }
          />

          <LeadSalesSection
            businessId={businessId}
            conversationId={conversationId}
            beside={
              <section className="ch-dato" aria-label="Mensajes">
                <h3>Mensajes</h3>
                <p className="ch-grande">{messageCount.toLocaleString("es-CO")}</p>
              </section>
            }
          >
            <section className="ch-dato ch-claro" data-ancho data-tono="blanco" style={{ background: "#fff" }} aria-label="Datos de contacto">
              <h3>
                Datos de contacto <Saved show={isSaved("contact")} />
              </h3>
              <label className="ch-linea">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="8.5" r="3.7" />
                  <path d="M5 19.5c.8-3.4 3.5-5.2 7-5.2s6.2 1.8 7 5.2" />
                </svg>
                <input
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onBlur={() => saveContact("name")}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  maxLength={120}
                  placeholder="Agregar nombre"
                  aria-label="Nombre del contacto"
                />
              </label>
              <div className="ch-linea">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5.5a2 2 0 0 1 2-2z" />
                </svg>
                <span className="min-w-0 flex-1 truncate text-sm tabular-nums">{formatPhone(customerPhone)}</span>
                {/* No wa.me link for a username contact: Meta hides their number. */}
                {!isBsuid(customerPhone) && (
                  <a
                    href={`https://wa.me/${customerPhone.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir en WhatsApp"
                    className="flex-none text-xs font-semibold underline underline-offset-2"
                  >
                    Abrir
                  </a>
                )}
              </div>
              <label className="ch-linea">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="3.5" />
                  <path d="M4 7.5l8 6 8-6" />
                </svg>
                <input
                  type="email"
                  value={emailValue}
                  onChange={(e) => setEmailValue(e.target.value)}
                  onBlur={() => saveContact("email")}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  maxLength={200}
                  placeholder="Agregar correo"
                  aria-label="Correo electrónico"
                />
              </label>
              {errorOf("contact")}
            </section>

            <section className="ch-dato" data-ancho={wide} data-tono={!notesValue && editing !== "notes" ? "vacio" : undefined} aria-label="Notas">
              <h3>
                Notas <Saved show={isSaved("notes")} />
              </h3>
              {editing === "notes" ? (
                <textarea
                  autoFocus
                  value={notesValue}
                  onChange={(e) => setNotesValue(e.target.value)}
                  onBlur={saveNotes}
                  placeholder="Escribe algo sobre este cliente. Se guarda solo."
                  aria-label="Notas sobre este cliente"
                  rows={5}
                  className="ch-campo resize-none"
                />
              ) : (
                <button type="button" onClick={() => setEditing("notes")} className="block w-full text-left">
                  {notesValue ? (
                    <span className="line-clamp-5 whitespace-pre-wrap break-words text-sm text-ink">{notesValue}</span>
                  ) : (
                    <span className="font-semibold text-ink">+ Escribir</span>
                  )}
                </button>
              )}
              {errorOf("notes")}
            </section>

            <section className="ch-dato" data-ancho={wide} data-tono={tagList.length === 0 && editing !== "tags" ? "vacio" : undefined} aria-label="Etiquetas">
              <h3>
                Etiquetas <Saved show={isSaved("tags")} />
              </h3>
              {tagList.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {tagList.map((tag) => (
                    <span key={tag} className="ch-pastilla !flex max-w-full items-center gap-1">
                      <span className="truncate">{tag}</span>
                      <button type="button" onClick={() => saveTags(tagList.filter((t) => t !== tag))} className="-mr-1 px-1 text-ink-muted hover:text-ink" aria-label={`Quitar ${tag}`}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {editing === "tags" ? (
                <>
                  <form
                    className="flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTag(tagInput);
                    }}
                  >
                    <input autoFocus value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="Nueva etiqueta" aria-label="Nueva etiqueta" maxLength={40} className="ch-campo" />
                    <button type="submit" className="ch-boton" data-tono="suave">
                      Agregar
                    </button>
                  </form>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TAG_SUGGESTIONS.filter((t) => !tagList.includes(t)).map((t) => (
                      <button key={t} type="button" onClick={() => addTag(t)} className="ch-pastilla hover:!bg-surface-3">
                        + {t}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addTag(tagInput);
                      setEditing(null);
                    }}
                    className="mt-2.5 text-[13px] font-semibold text-accent"
                  >
                    Listo
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setEditing("tags")} className="block w-full text-left font-semibold text-ink">
                  + Agregar
                </button>
              )}
              {errorOf("tags")}
            </section>
          </LeadSalesSection>
        </div>
      </aside>
    </>
  );
}

function AppointmentTile({
  at,
  note,
  pending,
  error,
  onSave,
}: {
  at: Date | null;
  note: string | null;
  pending: boolean;
  error: React.ReactNode;
  onSave: (at: string | null, note: string | null, done: () => void) => void;
}) {
  // While it is open, the form holds its own copy; closed, the tile always shows what is saved (the AI may change it).
  const [form, setForm] = useState<{ date: string; note: string } | null>(null);
  const zone = useSyncExternalStore(noopSubscribe, browserZone, serverZone);
  const label = at ? appointmentLabel(at, new Date(), zone) : null;

  if (form) {
    return (
      <form
        className="ch-dato"
        data-ancho
        onSubmit={(e) => {
          e.preventDefault();
          if (form.date) onSave(new Date(form.date).toISOString(), form.note.trim() || null, () => setForm(null));
        }}
      >
        <h3>{at ? "Cambiar la cita" : "Agendar una cita"}</h3>
        <div className="mt-1.5 grid gap-2">
          <input
            autoFocus
            required
            type="datetime-local"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            aria-label="Fecha y hora de la cita"
            className="ch-campo"
          />
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="¿Para qué es? Ej.: valoración" aria-label="Detalle de la cita" className="ch-campo" />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="ch-boton" data-tono="lima">
              {pending ? "Guardando…" : "Guardar cita"}
            </button>
            <button type="button" onClick={() => setForm(null)} className="ch-boton" data-tono="suave">
              Cancelar
            </button>
            {at && (
              <button type="button" disabled={pending} onClick={() => onSave(null, null, () => setForm(null))} className="px-2 text-[13px] font-semibold text-error">
                Quitar cita
              </button>
            )}
          </div>
        </div>
        {error}
      </form>
    );
  }

  const open = () => setForm({ date: toLocalInputValue(at), note: note ?? "" });
  if (!label) {
    return (
      <section className="ch-dato" data-ancho aria-label="Cita">
        <h3>Próxima cita</h3>
        <p className="ch-grande">Sin cita</p>
        <p className="mb-2.5 mt-1 text-[13px] text-ink-muted">La IA la anota sola cuando el cliente confirma fecha y hora.</p>
        <button type="button" onClick={open} className="ch-boton" data-tono="suave">
          Agendar yo
        </button>
      </section>
    );
  }
  return (
    <section className="ch-dato" data-ancho data-tono={label.past ? undefined : "lima"} aria-label="Cita">
      <h3>{label.past ? "Última cita" : "Próxima cita"}</h3>
      <p className="ch-grande pr-20" suppressHydrationWarning>
        {label.day}
        <br />
        {label.time}
      </p>
      {note && <p className="mt-1 max-w-[70%] break-words text-sm">{note}</p>}
      <button type="button" onClick={open} className="mt-2 text-[13px] font-semibold underline underline-offset-2">
        {label.past ? "Agendar otra" : "Cambiar"}
      </button>
      {!label.past && <Robot />}
    </section>
  );
}
