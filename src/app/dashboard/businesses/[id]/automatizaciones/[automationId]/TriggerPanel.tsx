"use client";

import { IconText } from "@/components/Icon";
import { useState } from "react";
import type { Trigger } from "@/lib/automations/flow";
import { defaultTrigger, TRIGGER_LABELS } from "@/lib/automations/flowEdit";
import { inputClass, type EditorData } from "./StepForm";

// "Disparadores": what makes the flow start. Any one of them is enough.

const TYPES = Object.keys(TRIGGER_LABELS) as Trigger["type"][];

const HELP: Record<Trigger["type"], string> = {
  new_conversation: "Cada persona que te escribe por primera vez, sea cual sea.",
  message: "El cliente escribe alguna de estas palabras.",
  any_message: "El cliente escribe cualquier mensaje. A cada chat le empieza el flujo una sola vez cada 24 horas.",
  stage_changed: "Cuando un lead llega a esa etapa de tu CRM (porque lo moviste, la IA o un flujo). Para varias etapas, agrega un disparador por cada una.",
  tag_added: "Un lead recibe esa etiqueta.",
  appointment_booked: "Un lead agenda una cita.",
};

/** «Para quién»: all chats, or only those in one embudo (funnel) and, if wanted, one stage of it. */
function AudienceFields({ id, trigger, data, onChange }: { id: string; trigger: Exclude<Trigger, { type: "stage_changed" }>; data: EditorData; onChange: (t: Trigger) => void }) {
  const audience = trigger.audience ?? {};
  const set = (next: { pipelineId?: string; stageId?: string }) => onChange({ ...trigger, audience: next.pipelineId || next.stageId ? next : undefined });
  const stages = audience.pipelineId ? data.stages.filter((s) => s.pipelineId === audience.pipelineId) : data.stages;
  return (
    <div className="space-y-2 rounded-lg border border-border/70 p-2.5">
      <p className="text-xs font-semibold text-ink">¿Para quién es?</p>
      <div className="space-y-1">
        <label htmlFor={`${id}-pipeline`} className="block text-xs text-ink-muted">
          Embudo
        </label>
        <select id={`${id}-pipeline`} value={audience.pipelineId ?? ""} onChange={(e) => set({ pipelineId: e.target.value || undefined })} className={inputClass}>
          <option value="">Todos los embudos</option>
          {data.pipelines.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-audience-stage`} className="block text-xs text-ink-muted">
          Etapa
        </label>
        <select id={`${id}-audience-stage`} value={audience.stageId ?? ""} onChange={(e) => set({ pipelineId: audience.pipelineId, stageId: e.target.value || undefined })} className={inputClass}>
          <option value="">Cualquier etapa</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {audience.pipelineId ? s.name : `${s.name} · ${s.pipelineName}`}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[11px] leading-relaxed text-ink-faint">Solo empieza con los chats que estén ahí. Si lo dejas en «Todos», es para cualquiera.</p>
    </div>
  );
}

function TriggerCard({ index, trigger, data, onChange, onRemove }: { index: number; trigger: Trigger; data: EditorData; onChange: (t: Trigger) => void; onRemove: () => void }) {
  const id = `trigger-${index}`;
  return (
    <li className="space-y-2.5 rounded-xl border border-border bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-ink">{TRIGGER_LABELS[trigger.type]}</p>
        <button type="button" onClick={onRemove} className="flex-none rounded-lg px-2 py-1 text-xs font-semibold text-[#d03b3b] transition hover:bg-[#d03b3b]/10" aria-label={`Quitar el disparador ${index + 1}`}>
          Quitar
        </button>
      </div>
      <p className="text-xs leading-relaxed text-ink-muted">{HELP[trigger.type]}</p>
      {trigger.type !== "stage_changed" && trigger.type !== "new_conversation" && <AudienceFields id={id} trigger={trigger} data={data} onChange={onChange} />}
      {trigger.type === "message" && (
        <div className="space-y-2">
          <label htmlFor={`${id}-keywords`} className="block text-xs font-semibold text-ink-muted">
            Palabras o frases (una por línea)
          </label>
          <textarea
            id={`${id}-keywords`}
            value={trigger.keywords.join("\n")}
            onChange={(e) => onChange({ ...trigger, keywords: e.target.value.split("\n").slice(0, 20) })}
            onBlur={(e) => onChange({ ...trigger, keywords: e.target.value.split("\n").map((k) => k.trim()).filter(Boolean) })}
            rows={3}
            className={`${inputClass} resize-y`}
            placeholder={"precio\ncuánto cuesta"}
          />
          <label htmlFor={`${id}-match`} className="block text-xs font-semibold text-ink-muted">
            El mensaje…
          </label>
          <select id={`${id}-match`} value={trigger.match ?? "contains"} onChange={(e) => onChange({ ...trigger, match: e.target.value as "contains" | "exact" })} className={inputClass}>
            <option value="contains">Contiene la palabra</option>
            <option value="exact">Es exactamente la palabra</option>
          </select>
          
        </div>
      )}
      {trigger.type === "stage_changed" && (
        <div className="space-y-2">
          <label htmlFor={`${id}-pipeline`} className="block text-xs font-semibold text-ink-muted">
            Embudo
          </label>
          <select
            id={`${id}-pipeline`}
            value={data.stages.find((s) => s.id === trigger.stageId)?.pipelineId ?? ""}
            onChange={(e) => onChange({ ...trigger, stageId: data.stages.find((s) => s.pipelineId === e.target.value)?.id ?? trigger.stageId })}
            className={inputClass}
          >
            {data.pipelines.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <label htmlFor={`${id}-stage`} className="block text-xs font-semibold text-ink-muted">
            Etapa a la que llega el lead
          </label>
          <select id={`${id}-stage`} value={trigger.stageId} onChange={(e) => onChange({ ...trigger, stageId: e.target.value })} className={inputClass}>
            {data.stages
              .filter((s) => s.pipelineId === (data.stages.find((x) => x.id === trigger.stageId)?.pipelineId ?? s.pipelineId))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </div>
      )}
      {trigger.type === "tag_added" && (
        <div className="space-y-1">
          <label htmlFor={`${id}-tag`} className="block text-xs font-semibold text-ink-muted">
            Etiqueta
          </label>
          <input id={`${id}-tag`} value={trigger.tag} onChange={(e) => onChange({ ...trigger, tag: e.target.value })} maxLength={40} className={inputClass} />
        </div>
      )}
    </li>
  );
}

/**
 * Who answers, in plain words: a flow that starts with the customer's message
 * takes the place of the AI while it runs; one that starts on its own
 * (a tag, a stage, a booked appointment) can reach the customer outside
 * WhatsApp's 24 hours, where only an approved template may be sent.
 */
export function triggerNote(triggers: Trigger[]): string | null {
  const byMessage = triggers.some((t) => t.type === "message" || t.type === "any_message" || t.type === "new_conversation");
  const onItsOwn = triggers.some((t) => t.type === "tag_added" || t.type === "stage_changed" || t.type === "appointment_booked");
  const parts: string[] = [];
  if (byMessage) parts.push("Si empieza con un mensaje del cliente, este flujo responde en lugar del agente de IA mientras dura, con mensajes normales (no plantillas). Al terminar, la IA retoma el chat.");
  if (onItsOwn) parts.push("Si empieza solo (etiqueta, etapa o cita), puede salir pasadas 24 h del último mensaje del cliente: ahí WhatsApp solo deja enviar plantillas aprobadas.");
  return parts.length ? parts.join(" ") : null;
}

export function TriggerPanel({ triggers, data, onChange, compact = false }: { triggers: Trigger[]; data: EditorData; onChange: (t: Trigger[]) => void; compact?: boolean }) {
  const [adding, setAdding] = useState(false);
  const free = TYPES.filter((t) => !(["new_conversation", "appointment_booked"].includes(t) && triggers.some((x) => x.type === t)));
  return (
    <section aria-labelledby="triggers-title" className="fl-card space-y-3 p-4">
      <div>
        <h2 id="triggers-title" className="text-base font-semibold text-ink">
          Disparadores
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">Con que pase uno, el flujo empieza.</p>
      </div>
      {triggerNote(triggers) && <p className="rounded-lg border border-border bg-background px-3 py-2 text-xs leading-relaxed text-ink-muted"><IconText text={`ℹ ${triggerNote(triggers)}`} /></p>}
      {triggers.length === 0 && <p className="rounded-lg border border-[#fab219]/50 bg-[#fab219]/10 px-3 py-2 text-xs text-ink">Sin disparador, el flujo nunca empieza. Agrega uno.</p>}
      <ul className={compact ? "grid grid-cols-1 gap-3" : "grid gap-3 md:grid-cols-2 xl:grid-cols-3"}>
        {triggers.map((t, i) => (
          <TriggerCard key={i} index={i} trigger={t} data={data} onChange={(next) => onChange(triggers.map((x, j) => (j === i ? next : x)))} onRemove={() => onChange(triggers.filter((_, j) => j !== i))} />
        ))}
      </ul>
      {adding ? (
        <ul className="space-y-1 rounded-xl border border-border bg-background p-1.5" role="menu" aria-label="Elige un disparador">
          {free.map((type) => (
            <li key={type}>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAdding(false);
                  onChange([...triggers, defaultTrigger(type, data.stages[0]?.id ?? "")]);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition hover:bg-surface-2"
              >
                {TRIGGER_LABELS[type]}
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setAdding(false)} className="w-full rounded-lg px-3 py-2 text-left text-xs text-ink-muted transition hover:bg-surface-2">
              Cancelar
            </button>
          </li>
        </ul>
      ) : (
        <button type="button" onClick={() => setAdding(true)} disabled={triggers.length >= 10} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-ink-muted transition hover:border-accent hover:text-ink disabled:opacity-40">
          + Disparador
        </button>
      )}
    </section>
  );
}
