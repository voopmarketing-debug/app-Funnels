"use client";

import { useRef, useState } from "react";
import { checkFlow, type Flow, type Trigger } from "@/lib/automations/flow";
import { resumeAfterPause, resumeAfterReply, startFlow, type FlowIo, type RunOutcome, type Vars } from "@/lib/automations/interpreter";
import type { LeadView } from "@/lib/automations/text";
import { STEP_META } from "../../stepMeta";
import type { EditorData } from "../StepForm";

// "Probar este flujo": runs the flow in the browser with a made-up contact, so
// a person sees what their customer would see before switching it on. Nothing
// is sent anywhere; waits can be skipped, and the replies are typed or tapped
// here. It uses the same interpreter as the real thing, with a fake channel.

type Item = { id: number; who: "bot" | "customer" | "system"; text: string };
type Pending =
  | { kind: "reply"; stepId: string; choices: { id: string; title: string }[] }
  | { kind: "time"; stepId: string; resumeAt: Date }
  | { kind: "end"; text: string };

const DAY = 86_400_000;
const unitText = (n: number, unit: string) => `${n} ${unit === "minutes" ? "min" : unit === "hours" ? "h" : n === 1 ? "día" : "días"}`;

function describeWait(flow: Flow, stepId: string, resumeAt: Date, now: Date): string {
  const step = flow.steps[stepId];
  if (step?.type === "pause") return step.anchor === "appointment" ? `Espera hasta ${unitText(step.amount, step.unit)} antes de la cita` : `Espera ${unitText(step.amount, step.unit)}`;
  const minutes = Math.round((resumeAt.getTime() - now.getTime()) / 60_000);
  return `Espera ${minutes} min`;
}

export function FlowSimulator({ flow, triggers, data, onClose }: { flow: Flow; triggers: Trigger[]; data: EditorData; onClose: () => void }) {
  const [name, setName] = useState("Ana");
  const [firstMessage, setFirstMessage] = useState(() => {
    const t = triggers.find((x) => x.type === "message");
    return t && t.type === "message" ? t.keywords[0] : "Hola";
  });
  const [stageId, setStageId] = useState(data.stages[0]?.id ?? "");
  const [hasAppointment, setHasAppointment] = useState(triggers.some((t) => t.type === "appointment_booked"));
  const [items, setItems] = useState<Item[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [started, setStarted] = useState(false);
  const [text, setText] = useState("");
  const [repliedMeanwhile, setRepliedMeanwhile] = useState(false);
  const [path, setPath] = useState<string[]>([]);

  const lead = useRef<LeadView | null>(null);
  const vars = useRef<Vars>({});
  const clock = useRef(0);
  const counter = useRef(0);

  const valid = checkFlow(flow);

  const push = (who: Item["who"], line: string) => setItems((all) => [...all, { id: ++counter.current, who, text: line }]);

  function makeIo(): FlowIo {
    const l = lead.current as LeadView;
    const io: FlowIo = {
      lead: () => l,
      now: () => new Date(clock.current),
      sendText: async (t, opts) => push("bot", opts.asTemplate ? `📨 Plantilla: ${t}` : t),
      sendButtons: async (t, buttons) => push("bot", `${t}\n${buttons.map((b) => `▫ ${b.title}`).join("\n")}`),
      sendList: async (t, _b, rows) => push("bot", `${t}\n${rows.map((r) => `▫ ${r.title}`).join("\n")}`),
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
      appointmentAt: hasAppointment ? new Date(clock.current + 2 * DAY) : null,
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
    if (triggers.some((t) => t.type === "message" || t.type === "new_conversation")) push("customer", firstMessage || "Hola");
    settle(await startFlow(valid.flow, makeIo()));
  }

  async function reply(t: string, replyId?: string) {
    if (pending?.kind !== "reply" || !valid.ok || !lead.current) return;
    const stepId = pending.stepId;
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
        <p className="m-4 rounded-xl border border-[#fab219]/50 bg-[#fab219]/10 p-3 text-sm text-ink">Completa los pasos marcados con ⚠ para poder probarlo. {valid.errors[0]}</p>
      ) : !started ? (
        <div className="space-y-3 overflow-y-auto p-4">
          <p className="text-xs text-ink-muted">Se hace con un contacto inventado. No se envía nada por WhatsApp.</p>
          <label className="block space-y-1 text-xs font-semibold text-ink-muted">
            Nombre del cliente
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={field} />
          </label>
          {triggers.some((t) => t.type === "message") && (
            <label className="block space-y-1 text-xs font-semibold text-ink-muted">
              Lo primero que escribe
              <input value={firstMessage} onChange={(e) => setFirstMessage(e.target.value)} maxLength={120} className={field} />
            </label>
          )}
          {data.stages.length > 0 && (
            <label className="block space-y-1 text-xs font-semibold text-ink-muted">
              Etapa en la que está
              <select value={stageId} onChange={(e) => setStageId(e.target.value)} className={field}>
                {data.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.pipelineName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={hasAppointment} onChange={(e) => setHasAppointment(e.target.checked)} />
            Tiene una cita en 2 días
          </label>
          <button type="button" onClick={begin} className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
            Empezar la prueba
          </button>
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
                <div key={m.id} className={`flex ${m.who === "customer" ? "justify-end" : "justify-start"}`}>
                  <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${m.who === "customer" ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink"}`}>{m.text}</p>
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
                {pending.choices.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pending.choices.map((c) => (
                      <button key={c.id} type="button" onClick={() => reply(c.title, c.id)} className="rounded-full border border-accent px-3 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-accent-ink">
                        {c.title}
                      </button>
                    ))}
                  </div>
                )}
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
    </aside>
  );
}
