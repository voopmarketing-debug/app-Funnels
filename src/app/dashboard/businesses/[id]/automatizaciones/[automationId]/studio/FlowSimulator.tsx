"use client";

import { IconText } from "@/components/Icon";
import { useRef, useState } from "react";
import { checkFlow, type Flow, type Trigger } from "@/lib/automations/flow";
import { resumeAfterPause, resumeAfterReply, startFlow, type FlowIo, type RunOutcome, type Vars } from "@/lib/automations/interpreter";
import type { LeadView } from "@/lib/automations/text";
import { STEP_META } from "../../stepMeta";
import type { EditorData } from "../StepForm";
import { testFlowOnPhone } from "@/lib/automations/automationActions";

// "Probar este flujo": runs the flow in the browser with a made-up contact, so
// a person sees what their customer would see before switching it on. Nothing
// is sent anywhere; waits can be skipped, and the replies are typed or tapped
// here. It uses the same interpreter as the real thing, with a fake channel.

type Choice = { id: string; title: string; description?: string };
// What WhatsApp draws under a message: reply buttons, or one button that opens a menu.
type Choices = { kind: "buttons"; options: Choice[] } | { kind: "list"; menuText: string; options: Choice[] };
type Item = { id: number; who: "bot" | "customer" | "system"; text: string; choices?: Choices };
type Pending =
  | { kind: "reply"; stepId: string; choices: { id: string; title: string }[] }
  | { kind: "time"; stepId: string; resumeAt: Date }
  | { kind: "end"; text: string };

const DAY = 86_400_000;
const unitText = (n: number, unit: string) => `${n} ${unit === "minutes" ? "min" : unit === "hours" ? "h" : n === 1 ? "día" : "días"}`;

/** Two days from now at 10:00, in the browser's own time, as a datetime-local value. */
function defaultAppointment(): string {
  const d = new Date(new Date().getTime() + 2 * DAY);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "martes 8 de diciembre, 10:00 a. m." */
function appointmentLabel(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
}

function describeWait(flow: Flow, stepId: string, resumeAt: Date, now: Date): string {
  const step = flow.steps[stepId];
  if (step?.type === "pause") return step.anchor === "appointment" ? `Espera hasta ${unitText(step.amount, step.unit)} antes de la cita` : `Espera ${unitText(step.amount, step.unit)}`;
  const minutes = Math.round((resumeAt.getTime() - now.getTime()) / 60_000);
  return `Espera ${minutes} min`;
}

// The real thing: sends the saved flow to a phone number, and what that phone
// answers goes on through the normal path.
function RealTest({ businessId, automationId, dirty, canSend, isNew }: { businessId: string; automationId: string; dirty: boolean; canSend: boolean; isNew: boolean }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  async function send() {
    setBusy(true);
    setResult(null);
    try {
      const res = await testFlowOnPhone(businessId, automationId, phone);
      setResult(
        res.ok
          ? { tone: "ok", text: res.sent > 0 ? `Listo: te enviamos ${res.sent} mensaje${res.sent === 1 ? "" : "s"}. ${res.waitingReply ? "Respóndele desde ese teléfono para seguir el flujo." : "El flujo terminó."}` : "El flujo empezó pero no envió ningún mensaje todavía." }
          : { tone: "error", text: res.error },
      );
    } catch {
      setResult({ tone: "error", text: "No se pudo enviar la prueba. Inténtalo de nuevo." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <p className="text-sm font-bold text-ink">Probar de verdad en tu WhatsApp</p>
      <p className="text-xs text-ink-muted">Envía el flujo guardado a un número real y síguelo desde tu teléfono. Funciona aunque el flujo esté apagado.</p>
      <label className="block space-y-1 text-xs font-semibold text-ink-muted">
        Tu número de WhatsApp
        <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 123 4567" maxLength={20} className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent" />
      </label>
      {dirty && <p className="text-xs text-[#ff6b4a]">Tienes cambios sin guardar: se prueba la última versión guardada. Guarda primero para probar lo nuevo.</p>}
      <button type="button" onClick={send} disabled={busy || !canSend || phone.trim().length < 7} className="w-full rounded-xl border border-accent px-4 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent hover:text-accent-ink disabled:opacity-50">
        {busy ? "Enviando…" : "Enviarme la prueba"}
      </button>
      {!canSend && <p className="text-xs text-ink-muted">{isNew ? "Guarda el flujo primero para poder probarlo de verdad." : "Conecta tu WhatsApp para poder probar de verdad."}</p>}
      {result && (
        <p role="status" className={`rounded-lg border px-3 py-2 text-xs ${result.tone === "ok" ? "border-accent/40 bg-accent/10 text-ink" : "border-[#ff6b4a]/40 bg-[#ff6b4a]/10 text-ink"}`}>
          {result.text}
        </p>
      )}
    </div>
  );
}

export function FlowSimulator({ flow, triggers, data, onClose, businessId, automationId, dirty, canSend, isNew = false }: { flow: Flow; triggers: Trigger[]; data: EditorData; onClose: () => void; businessId: string; automationId: string; dirty: boolean; canSend: boolean; isNew?: boolean }) {
  const [name, setName] = useState("Ana");
  const [firstMessage, setFirstMessage] = useState(() => {
    const t = triggers.find((x) => x.type === "message");
    return t && t.type === "message" ? t.keywords[0] : "Hola";
  });
  const [stageId, setStageId] = useState(data.stages[0]?.id ?? "");
  // The appointment the made-up contact already has, as "YYYY-MM-DDTHH:mm" ("" = none).
  const [appointment, setAppointment] = useState(() => (triggers.some((t) => t.type === "appointment_booked") ? defaultAppointment() : ""));
  const [items, setItems] = useState<Item[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [started, setStarted] = useState(false);
  const [text, setText] = useState("");
  const [repliedMeanwhile, setRepliedMeanwhile] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [menu, setMenu] = useState<{ title: string; options: Choice[] } | null>(null);

  const lead = useRef<LeadView | null>(null);
  const vars = useRef<Vars>({});
  const clock = useRef(0);
  const counter = useRef(0);

  const valid = checkFlow(flow);
  // Only the latest message with options can still be answered by tapping.
  const lastChoiceId = [...items].reverse().find((i) => i.choices)?.id;

  const push = (who: Item["who"], line: string, choices?: Choices) => setItems((all) => [...all, { id: ++counter.current, who, text: line, choices }]);

  function makeIo(): FlowIo {
    const l = lead.current as LeadView;
    const io: FlowIo = {
      lead: () => l,
      now: () => new Date(clock.current),
      sendText: async (t, opts) => push("bot", opts.asTemplate ? `Plantilla: ${t}` : t),
      sendButtons: async (t, buttons) => push("bot", t, { kind: "buttons", options: buttons.map((b) => ({ id: b.id, title: b.title })) }),
      sendList: async (t, menuText, rows) => push("bot", t, { kind: "list", menuText, options: rows.map((r) => ({ id: r.id, title: r.title, description: r.description })) }),
      react: async (emoji) => push("system", `Reacciona con ${emoji}`),
      addNote: async (t) => push("system", `Nota interna: ${t}`),
      notifyTeam: async (t) => push("system", `Aviso a tu equipo: ${t}`),
      classify: async () => {
        push("system", "La IA no se simula aquí: el flujo sigue por «Si no encaja ninguna».");
        return null;
      },
      applyAction: async (a) => {
        if (a.kind === "add_tag") l.tags = [...l.tags, a.tag];
        if (a.kind === "remove_tag") l.tags = l.tags.filter((t) => t !== a.tag);
        if (a.kind === "move_stage") l.stageId = a.stageId;
        if (a.kind === "set_field" && a.field === "name") l.name = a.value;
        if (a.kind === "set_field" && a.field === "email") l.email = a.value;
        const stage = a.kind === "move_stage" ? data.stages.find((s) => s.id === a.stageId)?.name : null;
        push("system", a.kind === "move_stage" ? `Mueve al contacto a «${stage ?? "otra etapa"}»` : a.kind === "add_tag" ? `Pone la etiqueta «${a.tag}»` : a.kind === "remove_tag" ? `Quita la etiqueta «${a.tag}»` : a.kind === "set_field" ? `Guarda ${a.field === "name" ? "el nombre" : a.field === "email" ? "el correo" : "una nota"}: ${a.value}` : a.kind === "pause_ai" ? "Pausa la IA en este chat" : "Reactiva la IA en este chat");
      },
      http: async (url) => push("system", `Enviaría los datos a ${url}`),
      roundRobin: async () => push("system", "Reparte el contacto a un embudo del equipo"),
      startFlow: async () => push("system", "Pasaría la conversación a otro flujo"),
    };
    return io;
  }

  function settle(outcome: RunOutcome) {
    vars.current = outcome.vars;
    setPath((p) => [...p, ...outcome.executed]);
    if (outcome.status === "WAITING_REPLY") {
      const step = flow.steps[outcome.stepId];
      const choices = step?.type === "message" ? (step.buttons ?? []).map((b) => ({ id: b.id, title: b.title })) : step?.type === "list" ? step.rows.map((r) => ({ id: r.id, title: r.title })) : [];
      setPending({ kind: "reply", stepId: outcome.stepId, choices });
    } else if (outcome.status === "WAITING_TIME") {
      push("system", describeWait(flow, outcome.stepId, outcome.resumeAt, new Date(clock.current)));
      setPending({ kind: "time", stepId: outcome.stepId, resumeAt: outcome.resumeAt });
    } else if (outcome.status === "FAILED") {
      setPending({ kind: "end", text: `Se detuvo: ${outcome.error}` });
    } else {
      setPending({ kind: "end", text: outcome.status === "DONE" ? "El flujo terminó." : "El flujo se detuvo aquí." });
    }
  }

  async function begin() {
    if (!valid.ok) return;
    clock.current = new Date().getTime();
    const stage = stageId || data.stages[0]?.id || "";
    lead.current = {
      name: name.trim() || null,
      phone: "573000000000",
      email: null,
      tags: [],
      stageId: stage,
      appointmentAt: appointment ? new Date(appointment) : null,
      lastText: firstMessage,
      businessName: "Tu negocio",
      agendaUrl: "https://tu-agenda.example",
      timeZone: "America/Bogota",
      hour: 10,
      repliedSinceStart: false,
    };
    vars.current = {};
    setItems([]);
    setPath([]);
    setRepliedMeanwhile(false);
    setStarted(true);
    if (triggers.some((t) => t.type === "message" || t.type === "any_message" || t.type === "new_conversation")) push("customer", firstMessage || "Hola");
    settle(await startFlow(valid.flow, makeIo()));
  }

  async function reply(t: string, replyId?: string) {
    if (pending?.kind !== "reply" || !valid.ok || !lead.current) return;
    const stepId = pending.stepId;
    setMenu(null);
    push("customer", t);
    lead.current.lastText = t;
    lead.current.repliedSinceStart = true;
    setPending(null);
    setText("");
    settle(await resumeAfterReply(valid.flow, stepId, { text: t, replyId }, vars.current, makeIo()));
  }

  async function skipWait() {
    if (pending?.kind !== "time" || !valid.ok || !lead.current) return;
    const { stepId, resumeAt } = pending;
    clock.current = Math.max(clock.current, resumeAt.getTime());
    lead.current.repliedSinceStart = repliedMeanwhile;
    setPending(null);
    push("system", repliedMeanwhile ? "Pasó el tiempo (y el cliente había respondido)" : "Pasó el tiempo (el cliente no respondió)");
    settle(await resumeAfterPause(valid.flow, stepId, vars.current, makeIo()));
  }

  const field = "w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent";

  return (
    <aside aria-label="Probar el flujo" className="absolute inset-y-0 right-0 z-10 flex w-full flex-col border-l border-border bg-surface shadow-2xl sm:w-[400px]">
      <div className="flex flex-none items-center gap-3 border-b border-border px-4 py-3">
        <p className="min-w-0 flex-1 text-sm font-bold text-ink">▶ Probar este flujo</p>
        <button type="button" onClick={onClose} aria-label="Cerrar la prueba" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-2 hover:text-ink">
          ✕
        </button>
      </div>

      {!valid.ok ? (
        <p className="m-4 rounded-xl border border-[#ff6b4a]/50 bg-[#ff6b4a]/10 p-3 text-sm text-ink"><IconText text={`Completa los pasos marcados con ⚠ para poder probarlo. ${valid.errors[0]}`} /></p>
      ) : !started ? (
        <div className="space-y-3 overflow-y-auto p-4">
          <p className="text-xs text-ink-muted">Se hace con un contacto inventado. No se envía nada por WhatsApp.</p>
          <label className="block space-y-1 text-xs font-semibold text-ink-muted">
            Nombre del cliente de prueba
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={field} />
            <span className="block font-normal text-ink-faint">Es el que saldrá donde escribiste [nombre del lead].</span>
          </label>
          {triggers.some((t) => t.type === "message") && (
            <label className="block space-y-1 text-xs font-semibold text-ink-muted">
              Lo primero que escribe
              <input value={firstMessage} onChange={(e) => setFirstMessage(e.target.value)} maxLength={120} className={field} />
            </label>
          )}
          {data.stages.length > 0 && (
            <label className="block space-y-1 text-xs font-semibold text-ink-muted">
              Etapa en la que está el cliente
              <span className="block font-normal text-ink-faint">Sirve para los pasos que preguntan «¿está en la etapa…?».</span>
              <select value={stageId} onChange={(e) => setStageId(e.target.value)} className={field}>
                {data.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.pipelineName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={!!appointment} onChange={(e) => setAppointment(e.target.checked ? defaultAppointment() : "")} />
              Ya tiene una cita agendada
            </label>
            {appointment && (
              <label className="block space-y-1 text-xs font-semibold text-ink-muted">
                Fecha y hora de la cita
                <input type="datetime-local" value={appointment} onChange={(e) => setAppointment(e.target.value)} className={field} />
                {appointmentLabel(appointment) && <span className="block font-normal text-ink-muted">{appointmentLabel(appointment)}</span>}
              </label>
            )}
          </div>
          <button type="button" onClick={begin} className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
            Empezar la prueba
          </button>
          <RealTest businessId={businessId} automationId={automationId} dirty={dirty} canSend={canSend} isNew={isNew} />
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
            {items.map((m) =>
              m.who === "system" ? (
                <p key={m.id} className="rounded-lg bg-surface-2 px-3 py-1.5 text-center text-xs text-ink-muted">
                  {m.text}
                </p>
              ) : (
                <div key={m.id} className={`flex flex-col gap-1 ${m.who === "customer" ? "items-end" : "items-start"}`}>
                  <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${m.who === "customer" ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink"}`}>{m.text}</p>
                  {m.choices && (
                    // Like WhatsApp: reply buttons sit under the message; a list shows one button that opens the menu.
                    <div className="flex w-full max-w-[85%] flex-col gap-1">
                      {m.choices.kind === "buttons" ? (
                        m.choices.options.map((c) => (
                          <button key={c.id} type="button" disabled={!(pending?.kind === "reply" && m.id === lastChoiceId)} onClick={() => void reply(c.title, c.id)} className="rounded-xl border border-border bg-surface px-3 py-2 text-center text-sm font-semibold text-accent transition hover:border-accent disabled:cursor-default disabled:opacity-60 disabled:hover:border-border">
                            {c.title}
                          </button>
                        ))
                      ) : (
                        <button
                          type="button"
                          disabled={!(pending?.kind === "reply" && m.id === lastChoiceId)}
                          onClick={() => setMenu({ title: m.text, options: (m.choices as Choices).options })}
                          className="rounded-xl border border-border bg-surface px-3 py-2 text-center text-sm font-semibold text-accent transition hover:border-accent disabled:cursor-default disabled:opacity-60 disabled:hover:border-border"
                        >
                          <IconText text={`☰ ${m.choices.menuText || "Ver opciones"}`} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ),
            )}
            {path.length > 0 && (
              <p className="pt-2 text-[11px] leading-relaxed text-ink-faint">
                Camino: {path.map((id) => (flow.steps[id] ? STEP_META[flow.steps[id].type].label : id)).join(" → ")}
              </p>
            )}
          </div>
          <div className="flex-none space-y-2 border-t border-border p-3">
            {pending?.kind === "reply" && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (text.trim()) void reply(text.trim());
                  }}
                  className="flex gap-2"
                >
                  <input aria-label="Respuesta del cliente" value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe como el cliente…" maxLength={300} className={field} />
                  <button type="submit" disabled={!text.trim()} className="rounded-lg bg-accent px-3 text-sm font-semibold text-accent-ink disabled:opacity-50">
                    Enviar
                  </button>
                </form>
              </>
            )}
            {pending?.kind === "time" && (
              <>
                <label className="flex items-center gap-2 text-xs text-ink-muted">
                  <input type="checkbox" checked={repliedMeanwhile} onChange={(e) => setRepliedMeanwhile(e.target.checked)} />
                  El cliente responde mientras tanto
                </label>
                <button type="button" onClick={skipWait} className="w-full rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
                  ⏱ Pasar el tiempo
                </button>
              </>
            )}
            {pending?.kind === "end" && <p className="text-center text-xs font-semibold text-ink-muted">{pending.text}</p>}
            <button type="button" onClick={() => setStarted(false)} className="w-full rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:text-ink">
              Volver a empezar
            </button>
          </div>
        </>
      )}
      {menu && (
        <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/40" onClick={() => setMenu(null)}>
          <div role="dialog" aria-label="Opciones" onClick={(e) => e.stopPropagation()} className="max-h-[70%] overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-3 shadow-2xl">
            <div className="mb-2 flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">Elige una opción</p>
              <button type="button" onClick={() => setMenu(null)} aria-label="Cerrar el menú" className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-2 hover:text-ink">
                ✕
              </button>
            </div>
            <ul className="divide-y divide-border">
              {menu.options.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => void reply(o.title, o.id)} className="w-full px-2 py-2.5 text-left transition hover:bg-surface-2">
                    <span className="block text-sm font-semibold text-ink">{o.title}</span>
                    {o.description && <span className="block text-xs text-ink-muted">{o.description}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </aside>
  );
}
