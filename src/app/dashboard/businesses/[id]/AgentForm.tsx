"use client";

import { useActionState, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AGENT_PROMPT_TEMPLATE } from "@/lib/promptTemplate";
import { ASSISTANT_OPEN_EVENT } from "@/components/assistant/AssistantChat";
import { updateAgent } from "@/lib/actions";
import { TONE_OPTIONS, LENGTH_OPTIONS, INDUSTRY_OPTIONS } from "@/lib/agentOptions";
import { askConfirm } from "@/components/ConfirmHost";

type SaveState = { saved: boolean };

// Saving refreshes the page and this form is rebuilt with the new data, so the
// «Guardado» notice lives outside it for a few seconds.
let justSaved = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribeSaved = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
function markSaved() {
  justSaved = true;
  notify();
  setTimeout(() => {
    justSaved = false;
    notify();
  }, 5000);
}

const TONE_HINT: Record<string, string> = {
  cercano: "Como un amigo que sabe del tema",
  formal: "Trato serio y respetuoso",
  directo: "Sin rodeos, va al grano",
  divertido: "Ligero, con algo de humor",
};

function Chip({ bg, ink, children }: { bg: string; ink: string; children: ReactNode }) {
  return (
    <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-xl [&_svg]:h-5 [&_svg]:w-5" style={{ backgroundColor: bg, color: ink }}>
      {children}
    </span>
  );
}

const icon = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", viewBox: "0 0 24 24" } as const;
const SparkIcon = () => (
  <svg {...icon}>
    <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" />
    <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
  </svg>
);
const DocIcon = () => (
  <svg {...icon}>
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 12h5M10 16h5" />
  </svg>
);
const StoreIcon = () => (
  <svg {...icon}>
    <path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3" />
  </svg>
);
const VoiceIcon = () => (
  <svg {...icon}>
    <path d="M4 5h16v11H9l-5 4z" />
  </svg>
);
const RulerIcon = () => (
  <svg {...icon}>
    <path d="M4 8h16v8H4zM8 8v3M12 8v4M16 8v3" />
  </svg>
);

const choice = "flex cursor-pointer flex-col gap-0.5 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-[13px] text-ink transition hover:border-border-strong has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40";
const card = "rounded-2xl border border-border bg-surface-2/50 p-4 sm:p-5";

export function AgentForm({
  businessId,
  systemPrompt,
  tone,
  replyLength,
  industry,
}: {
  businessId: string;
  systemPrompt: string;
  tone: string;
  replyLength: string;
  industry: string;
}) {
  const [state, formAction, isPending] = useActionState<SaveState, FormData>(
    async (_prevState, formData) => {
      await updateAgent(businessId, formData);
      markSaved();
      return { saved: true };
    },
    { saved: false },
  );
  const promptRef = useRef<HTMLTextAreaElement>(null);

  async function applyTemplate() {
    const el = promptRef.current;
    if (!el) return;
    if (el.value.trim() && !(await askConfirm({ title: "¿Reemplazar tus instrucciones?", message: "Se cambian las instrucciones actuales por la plantilla maestra. Todavía no se guarda: puedes revisarla antes.", confirmLabel: "Sí, reemplazar" }))) return;
    el.value = AGENT_PROMPT_TEMPLATE;
    el.focus();
    el.setSelectionRange(0, 0);
    el.scrollTop = 0;
  }

  const [length, setLength] = useState(systemPrompt.length);
  const saved = useSyncExternalStore(subscribeSaved, () => justSaved, () => false);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={`${card} flex flex-col gap-3`}>
          <div className="flex items-center gap-3">
            <Chip bg="#e7defb" ink="#7a52d4">
              <SparkIcon />
            </Chip>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Que el asistente lo escriba</p>
              <p className="text-xs leading-snug text-ink-muted">Lo redacta con lo que ya sabe de tu negocio y tus chats.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent(ASSISTANT_OPEN_EVENT, {
                  detail: {
                    text: promptRef.current?.value.trim() ? "Revisa el prompt de mi agente y mis conversaciones, y propónme una versión mejorada" : "Escríbeme el prompt para mi agente de IA",
                  },
                }),
              )
            }
            className="self-start rounded-full border border-border-strong px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
          >
            Pedir al asistente
          </button>
        </div>
        <div className={`${card} flex flex-col gap-3`}>
          <div className="flex items-center gap-3">
            <Chip bg="#dcf3c9" ink="#4c9a2a">
              <DocIcon />
            </Chip>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Usar la plantilla maestra</p>
              <p className="text-xs leading-snug text-ink-muted">Un guion listo para completar con tus precios, horarios y reglas.</p>
            </div>
          </div>
          <button type="button" onClick={applyTemplate} className="self-start rounded-full border border-border-strong px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent">
            Usar plantilla
          </button>
        </div>
      </div>

      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <label htmlFor="systemPrompt" className="text-sm font-semibold text-ink">
              Instrucciones de tu agente
            </label>
            <p className="mt-0.5 text-xs text-ink-muted">Reemplaza cada [ ... ] con la información real de tu negocio y borra lo que no aplique.</p>
          </div>
          <span className="text-[11px] tabular-nums text-ink-faint">{length.toLocaleString("es")} caracteres</span>
        </div>
        <textarea
          ref={promptRef}
          id="systemPrompt"
          name="systemPrompt"
          defaultValue={systemPrompt}
          onInput={(e) => setLength(e.currentTarget.value.length)}
          placeholder="Pega aquí las instrucciones de tu negocio para el agente..."
          rows={12}
          required
          className="min-h-[16rem] w-full resize-y rounded-2xl border border-border bg-background px-4 py-3 text-[14px] leading-relaxed text-ink outline-none transition placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <fieldset className={`${card} space-y-3 lg:col-span-2`}>
          <legend className="sr-only">Tipo de negocio</legend>
          <div className="flex items-center gap-3">
            <Chip bg="#ffe8b0" ink="#b57d0a">
              <StoreIcon />
            </Chip>
            <div>
              <p className="text-sm font-semibold text-ink">Tipo de negocio</p>
              <p className="text-xs text-ink-muted">Ajusta ejemplos y vocabulario del agente.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {INDUSTRY_OPTIONS.map((o) => (
              <label key={o.value} className={`${choice} !rounded-full !px-4 !py-2`}>
                <input type="radio" name="industry" value={o.value} defaultChecked={o.value === industry} className="sr-only" />
                <span className="whitespace-nowrap font-medium leading-snug">{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${card} space-y-3 lg:col-span-2`}>
          <legend className="sr-only">Tono del agente</legend>
          <div className="flex items-center gap-3">
            <Chip bg="#ffd9e8" ink="#d6478f">
              <VoiceIcon />
            </Chip>
            <div>
              <p className="text-sm font-semibold text-ink">Cómo habla</p>
              <p className="text-xs text-ink-muted">El tono con el que responde.</p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {TONE_OPTIONS.map((o) => (
              <label key={o.value} className={choice}>
                <input type="radio" name="tone" value={o.value} defaultChecked={o.value === tone} className="sr-only" />
                <span className="whitespace-nowrap font-medium leading-snug">{o.label}</span>
                <span className="text-[11px] leading-snug text-ink-muted">{TONE_HINT[o.value]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${card} space-y-3 lg:col-span-2`}>
          <legend className="sr-only">Largo de respuestas</legend>
          <div className="flex items-center gap-3">
            <Chip bg="#cdeef2" ink="#2a97a6">
              <RulerIcon />
            </Chip>
            <div>
              <p className="text-sm font-semibold text-ink">Largo de las respuestas</p>
              <p className="text-xs text-ink-muted">Qué tanto escribe cada vez.</p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {LENGTH_OPTIONS.map((o) => (
              <label key={o.value} className={choice}>
                <input type="radio" name="replyLength" value={o.value} defaultChecked={o.value === replyLength} className="sr-only" />
                <span className="whitespace-nowrap font-medium leading-snug">{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center gap-3 border-t border-border bg-surface/90 px-5 py-4 backdrop-blur">
        <button type="submit" disabled={isPending} className="rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60">
          {isPending ? "Guardando..." : "Guardar cambios"}
        </button>
        {(saved || state.saved) && !isPending && <span role="status" className="text-sm font-medium text-accent">✓ Guardado</span>}
      </div>
    </form>
  );
}
