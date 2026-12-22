"use client";

import { MAX_BUTTON_TEXT, MAX_BUTTON_TITLE, MAX_FLOW_MESSAGES, MAX_PRIVATE_BUTTONS, MAX_STEP_TEXT, type FlowStep, type PrivateButton } from "@/lib/commentButtons";

const fieldBase =
  "rounded-lg border border-border bg-background px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none";

/** The buttons under one message: each opens a link, or (when `nextEnabled`) takes the person to the next message of the flow. */
export function ButtonsEditor({ buttons, onChange, nextEnabled, idPrefix, defaultNext = false }: { buttons: PrivateButton[]; onChange: (b: PrivateButton[]) => void; nextEnabled: boolean; idPrefix: string; /** The first button added goes to the next message (the usual case in a flow). */ defaultNext?: boolean }) {
  const set = (i: number, patch: PrivateButton) => onChange(buttons.map((b, j) => (j === i ? patch : b)));
  return (
    <div className="space-y-2">
      {buttons.map((b, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <input
            aria-label={`Texto del botón ${i + 1}`}
            value={b.text}
            maxLength={MAX_BUTTON_TITLE}
            onChange={(e) => set(i, { ...b, text: e.target.value })}
            placeholder="Texto del botón"
            className={`${fieldBase} w-40 flex-none`}
          />
          <select
            aria-label={`Qué hace el botón ${i + 1}`}
            value={b.next ? "next" : "link"}
            onChange={(e) => set(i, e.target.value === "next" ? { text: b.text, next: true } : { text: b.text, url: "" })}
            className={`${fieldBase} flex-none`}
          >
            <option value="link">Abre un enlace</option>
            {(nextEnabled || b.next) && <option value="next">Manda el siguiente mensaje</option>}
          </select>
          {b.next ? (
            <span className="min-w-0 flex-1 text-xs text-ink-muted">Cuando la persona lo toque, le llega el siguiente mensaje.</span>
          ) : (
            <input
              aria-label={`Enlace del botón ${i + 1}`}
              type="url"
              inputMode="url"
              id={`${idPrefix}-url-${i}`}
              value={b.url ?? ""}
              onChange={(e) => set(i, { ...b, url: e.target.value })}
              placeholder="https://…"
              className={`${fieldBase} min-w-[10rem] flex-1`}
            />
          )}
          <button type="button" onClick={() => onChange(buttons.filter((_, j) => j !== i))} aria-label={`Quitar botón ${i + 1}`} className="h-9 flex-none rounded-lg px-2 text-ink-muted hover:bg-surface-2 hover:text-ink">
            ✕
          </button>
        </div>
      ))}
      {buttons.length < MAX_PRIVATE_BUTTONS && (
        <button type="button" onClick={() => onChange([...buttons, defaultNext && nextEnabled && !buttons.some((b) => b.next) ? { text: "", next: true } : { text: "", url: "" }])} className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-accent">
          + Agregar botón
        </button>
      )}
    </div>
  );
}

/** What the person sees: the text with its buttons underneath, like the chat. */
export function MessagePreview({ text, buttons }: { text: string; buttons: PrivateButton[] }) {
  if (!text.trim()) return null;
  return (
    <div className="max-w-sm overflow-hidden rounded-2xl border border-border bg-surface-2" aria-label="Así lo verá la persona">
      <p className="whitespace-pre-wrap px-3 py-2 text-sm text-ink">{text}</p>
      {buttons
        .filter((b) => b.text.trim())
        .map((b, i) => (
          <span key={i} className="block border-t border-border px-3 py-2 text-center text-sm font-semibold text-accent">
            {b.text}
          </span>
        ))}
    </div>
  );
}

/** Messages 2…15 of the flow: each one is sent when the person taps the «siguiente» button of the message before. */
export function FlowStepsEditor({ steps, onChange }: { steps: FlowStep[]; onChange: (s: FlowStep[]) => void }) {
  const setStep = (i: number, patch: Partial<FlowStep>) => onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="space-y-3">
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        return (
          <div key={i} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Mensaje {i + 2}</p>
              <button type="button" onClick={() => onChange(steps.filter((_, j) => j !== i))} className="text-xs font-semibold text-ink-muted hover:text-error">
                Quitar mensaje
              </button>
            </div>
            <textarea
              aria-label={`Texto del mensaje ${i + 2}`}
              value={step.text}
              onChange={(e) => setStep(i, { text: e.target.value })}
              rows={2}
              maxLength={MAX_STEP_TEXT}
              placeholder="Escribe lo que le llega después de tocar el botón"
              className={`${fieldBase} w-full`}
            />
            {step.buttons.some((b) => b.text.trim()) && step.text.length > MAX_BUTTON_TEXT && (
              <p className="text-xs text-error">Con botones el mensaje admite {MAX_BUTTON_TEXT} letras; si pasa, los enlaces van dentro del texto.</p>
            )}
            <ButtonsEditor
              buttons={step.buttons}
              // A «next» button on the last message opens a new empty message after it.
              onChange={(buttons) =>
                onChange(
                  steps.map((s, j) => (j === i ? { ...s, buttons } : s)).concat(isLast && buttons.some((b) => b.next) ? [{ text: "", buttons: [] }] : []),
                )
              }
              nextEnabled={!isLast || steps.length < MAX_FLOW_MESSAGES - 1}
              idPrefix={`step-${i}`}
              defaultNext
            />
            <MessagePreview text={step.text} buttons={step.buttons} />
          </div>
        );
      })}
      {steps.length < MAX_FLOW_MESSAGES - 1 && (
        <button type="button" onClick={() => onChange([...steps, { text: "", buttons: [] }])} className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-accent">
          + Agregar mensaje siguiente
        </button>
      )}
      <p className="text-xs text-ink-muted">Hasta {MAX_FLOW_MESSAGES} mensajes en total. Cada uno llega cuando la persona toca el botón «Manda el siguiente mensaje» del anterior.</p>
    </div>
  );
}
