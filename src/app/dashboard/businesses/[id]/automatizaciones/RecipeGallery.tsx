"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRecipeAutomation } from "@/lib/automations/automationActions";
import { MAX_REMINDERS, MAX_STAGE_MESSAGES } from "@/lib/automations/recipes";

// Ready-made automations, the way Kommo's digital pipeline offers them but
// shorter to set up: pick what to send and when, and the flow is built (and
// switched on) behind the scenes. The result is a normal flow that the visual
// editor opens.

type Unit = "minutes" | "hours" | "days";
export type RecipeStage = { id: string; name: string; pipelineName: string };
export type RecipeTemplate = { id: string; name: string; category: string; body: string };

type Preset = {
  key: string;
  kind: "stage_sequence" | "appointment_sequence";
  title: string;
  description: string;
  /** What each message is called in the form. */
  noun: string;
  messages: { amount: number; unit: Unit }[];
  stopOnReply: boolean;
  /** Which kind of template fits best: utility ones cost the customer less. */
  tip: string;
};

export const RECIPE_PRESETS: Preset[] = [
  {
    key: "seguimiento",
    kind: "stage_sequence",
    title: "Seguimiento si no responde",
    description: "Cuando un contacto entra a una etapa y no contesta, le escribes de nuevo a los 1, 3 o 7 días.",
    noun: "Seguimiento",
    messages: [
      { amount: 1, unit: "days" },
      { amount: 2, unit: "days" },
    ],
    stopOnReply: true,
    tip: "Usa una plantilla de Utilidad o de Marketing, según lo que digas.",
  },
  {
    key: "promocion",
    kind: "stage_sequence",
    title: "Promoción en una etapa",
    description: "Envía una oferta o novedad a quien llegue a la etapa que elijas, después del tiempo que quieras.",
    noun: "Promoción",
    messages: [{ amount: 1, unit: "days" }],
    stopOnReply: false,
    tip: "Las promociones deben usar una plantilla de Marketing.",
  },
  {
    key: "bienvenida",
    kind: "stage_sequence",
    title: "Bienvenida al entrar a la etapa",
    description: "Un mensaje al instante cuando alguien llega a la etapa: gracias por escribirnos, qué sigue.",
    noun: "Bienvenida",
    messages: [{ amount: 0, unit: "minutes" }],
    stopOnReply: false,
    tip: "Una plantilla de Utilidad funciona bien aquí.",
  },
  {
    key: "reactivar",
    kind: "stage_sequence",
    title: "Reactivar contactos fríos",
    description: "Vuelve a escribirle a quien quedó en «Perdido» o sin avance, a los 7 y 15 días.",
    noun: "Reactivación",
    messages: [
      { amount: 7, unit: "days" },
      { amount: 8, unit: "days" },
    ],
    stopOnReply: true,
    tip: "Usa una plantilla de Marketing con una razón para volver.",
  },
  {
    key: "postventa",
    kind: "stage_sequence",
    title: "Gracias y reseña después de una venta",
    description: "Cuando un contacto pasa a «Ganado», agradécele y pídele su opinión al día siguiente.",
    noun: "Mensaje",
    messages: [{ amount: 1, unit: "days" }],
    stopOnReply: false,
    tip: "Una plantilla de Utilidad con el enlace de la reseña.",
  },
  {
    key: "recordatorio-cita",
    kind: "appointment_sequence",
    title: "Recordatorio de cita",
    description: "Avisa antes de cada cita: un día antes y unas horas antes. Si la cita se mueve o se cancela, se detiene sola.",
    noun: "Recordatorio",
    messages: [
      { amount: 1, unit: "days" },
      { amount: 2, unit: "hours" },
    ],
    stopOnReply: false,
    tip: "Usa una plantilla de Utilidad con la fecha y la hora de la cita.",
  },
];

const UNIT_LABEL: Record<Unit, string> = { minutes: "minutos", hours: "horas", days: "días" };
const fieldClass = "rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink outline-none focus:border-accent";
const inputClass = `w-full ${fieldClass}`;
const smallButton = "rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-accent hover:text-ink disabled:opacity-40";

type Draft = { amount: number; unit: Unit; templateId: string };

export function RecipeGallery({
  businessId,
  canEdit,
  stages,
  templates,
  templatesHref,
  initialKey,
  initialStageId,
}: {
  businessId: string;
  canEdit: boolean;
  stages: RecipeStage[];
  templates: RecipeTemplate[];
  templatesHref: string;
  initialKey?: string;
  initialStageId?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const first = RECIPE_PRESETS.find((p) => p.key === initialKey) ?? null;
  const [active, setActive] = useState<Preset | null>(first);
  const [formKey, setFormKey] = useState(0);

  // Arriving from a stage's ⚡ button: the window opens by itself, with that stage chosen.
  useEffect(() => {
    if (first) dialogRef.current?.showModal();
  }, [first]);

  return (
    <section className="space-y-3" aria-labelledby="recetas-title">
      <div>
        <h2 id="recetas-title" className="text-lg font-semibold text-ink">
          Automatizaciones listas
        </h2>
        <p className="text-sm text-ink-muted">Elige una, escoge la plantilla y cuándo se envía. Queda activa en un minuto y la puedes editar cuando quieras.</p>
      </div>
      {!canEdit && <p className="rounded-xl border border-border px-4 py-3 text-sm text-ink-muted">Para crearlas hace falta el permiso de flujos y tener el WhatsApp conectado.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {RECIPE_PRESETS.map((p) => (
          <li key={p.key} className="fl-card flex flex-col justify-between gap-3 p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-ink">{p.title}</h3>
              <p className="text-xs leading-relaxed text-ink-muted">{p.description}</p>
            </div>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                setActive(p);
                setFormKey((k) => k + 1);
                dialogRef.current?.showModal();
              }}
              className="self-start rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent disabled:opacity-40"
            >
              Configurar
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialogRef} className="fl-card-hero w-[calc(100%-2rem)] max-w-xl p-0">
        {active && <RecipeForm key={`${active.key}-${formKey}`} preset={active} businessId={businessId} stages={stages} templates={templates} templatesHref={templatesHref} initialStageId={initialStageId} onClose={() => dialogRef.current?.close()} />}
      </dialog>
    </section>
  );
}

function RecipeForm({
  preset,
  businessId,
  stages,
  templates,
  templatesHref,
  initialStageId,
  onClose,
}: {
  preset: Preset;
  businessId: string;
  stages: RecipeStage[];
  templates: RecipeTemplate[];
  templatesHref: string;
  initialStageId?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isStage = preset.kind === "stage_sequence";
  const maxMessages = isStage ? MAX_STAGE_MESSAGES : MAX_REMINDERS;
  const [name, setName] = useState(preset.title);
  const [stageId, setStageId] = useState(initialStageId && stages.some((s) => s.id === initialStageId) ? initialStageId : (stages[0]?.id ?? ""));
  const [messages, setMessages] = useState<Draft[]>(preset.messages.map((m) => ({ ...m, templateId: "" })));
  const [stopOnReply, setStopOnReply] = useState(preset.stopOnReply);
  const [stopOnAppointment, setStopOnAppointment] = useState(preset.key === "seguimiento" || preset.key === "reactivar");
  const [stopTagOn, setStopTagOn] = useState(false);
  const [stopTag, setStopTag] = useState("");
  const [quietHours, setQuietHours] = useState(true);
  const [moveTo, setMoveTo] = useState("");
  const [error, setError] = useState<string | null>(null);

  const update = (i: number, patch: Partial<Draft>) => setMessages((all) => all.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const bodyOf = (id: string) => templates.find((t) => t.id === id)?.body ?? "";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (messages.some((m) => !m.templateId)) return setError("Elige una plantilla en cada mensaje.");
    if (isStage && stopTagOn && !stopTag.trim()) return setError("Escribe la etiqueta que detiene el seguimiento, o desmarca esa opción.");
    const payload = isStage
      ? { kind: "stage_sequence", name, stageId, stopOnReply, stopOnAppointment, stopTag: stopTagOn ? stopTag.trim() || null : null, quietHours, moveToStageId: moveTo || null, messages: messages.map((m) => ({ ...m, body: bodyOf(m.templateId) || "-" })) }
      : { kind: "appointment_sequence", name, messages: messages.map((m) => ({ ...m, body: bodyOf(m.templateId) || "-" })) };
    startTransition(async () => {
      const res = await createRecipeAutomation(businessId, payload);
      if (!res.ok) return setError(res.error);
      onClose();
      router.push(`/dashboard/businesses/${businessId}/automatizaciones`);
      router.refresh();
    });
  }

  if (templates.length === 0) {
    return (
      <div className="space-y-4 p-6">
        <h3 className="text-base font-semibold text-ink">{preset.title}</h3>
        <p className="text-sm text-ink-muted">Para enviar mensajes automáticos necesitas al menos una plantilla aprobada por Meta.</p>
        <div className="flex gap-2">
          <Link href={templatesHref} className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
            Crear una plantilla
          </Link>
          <button type="button" onClick={onClose} className={smallButton}>
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  const stepLabel = (i: number) => {
    const m = messages[i];
    const unit = m.amount === 1 ? { minutes: "minuto", hours: "hora", days: "día" }[m.unit] : UNIT_LABEL[m.unit];
    if (!isStage) return `${m.amount} ${unit} antes de la cita`;
    if (m.amount === 0 && i === 0) return "Al instante";
    return `${m.amount} ${unit} ${i === 0 ? "después de entrar a la etapa" : "después del anterior"}`;
  };
  const exitCard = "flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 text-sm transition has-[:checked]:border-accent has-[:checked]:bg-accent/5";

  return (
    <form onSubmit={submit} className="max-h-[88vh] space-y-6 overflow-y-auto p-6 pr-14">
      <div>
        <h3 className="text-lg font-bold text-ink">{preset.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">{preset.description}</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="recipe-name" className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Nombre
        </label>
        <input id="recipe-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputClass} />
      </div>

      {isStage && (
        <div className="space-y-1.5">
          <label htmlFor="recipe-stage" className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Empieza cuando un contacto entra a la etapa
          </label>
          <select id="recipe-stage" value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputClass}>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.pipelineName}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Qué se envía y cuándo</p>
          <p className="mt-0.5 text-xs text-ink-muted">Cada mensaje puede usar una plantilla distinta.</p>
        </div>
        <ol className="relative space-y-4 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-px before:bg-border">
          {messages.map((m, i) => (
            <li key={i} className="relative flex gap-3">
              <span className="relative z-10 flex h-8 w-8 flex-none items-center justify-center rounded-full border border-accent bg-background text-sm font-bold text-accent">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-3 rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {preset.noun} {messages.length > 1 ? i + 1 : ""}
                    </p>
                    <p className="text-xs text-ink-muted">{stepLabel(i)}</p>
                  </div>
                  {messages.length > 1 && (
                    <button type="button" onClick={() => setMessages((all) => all.filter((_, j) => j !== i))} className={smallButton}>
                      Quitar
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  <span>{isStage ? (i === 0 ? "Enviar" : "Enviar otros") : "Enviar"}</span>
                  <input
                    aria-label={`Tiempo del mensaje ${i + 1}`}
                    type="number"
                    min={isStage && i === 0 ? 0 : 1}
                    max={365}
                    value={m.amount}
                    onChange={(e) => update(i, { amount: Math.max(isStage && i === 0 ? 0 : 1, Math.floor(Number(e.target.value) || 0)) })}
                    className={`${fieldClass} w-20`}
                  />
                  <select aria-label={`Unidad del mensaje ${i + 1}`} value={m.unit} onChange={(e) => update(i, { unit: e.target.value as Unit })} className={`${fieldClass} w-28`}>
                    {(Object.keys(UNIT_LABEL) as Unit[]).map((u) => (
                      <option key={u} value={u}>
                        {UNIT_LABEL[u]}
                      </option>
                    ))}
                  </select>
                  <span>{isStage ? (m.amount === 0 && i === 0 ? "(al instante)" : i === 0 ? "después" : "después del anterior") : "antes de la cita"}</span>
                </div>
                <select aria-label={`Plantilla del mensaje ${i + 1}`} value={m.templateId} onChange={(e) => update(i, { templateId: e.target.value })} className={inputClass}>
                  <option value="">Elige la plantilla…</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.category === "UTILITY" ? "Utilidad" : "Marketing"}
                    </option>
                  ))}
                </select>
                {m.templateId && (
                  <p className="rounded-2xl rounded-tl-sm bg-[#1f3a2c] px-3.5 py-2.5 text-sm leading-relaxed text-white/90">{bodyOf(m.templateId).slice(0, 220)}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
        {messages.length < maxMessages && (
          <button type="button" onClick={() => setMessages((all) => [...all, { amount: 2, unit: isStage ? "days" : "hours", templateId: "" }])} className={smallButton}>
            + Agregar {isStage ? "otro mensaje" : "otro recordatorio"}
          </button>
        )}
        <p className="text-xs text-ink-muted">{preset.tip}</p>
      </div>

      {isStage ? (
        <>
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Cuándo dejar de enviar</p>
              <p className="mt-0.5 text-xs text-ink-muted">Antes de cada envío se revisa. Si ya pasó algo de esto, el contacto sale del seguimiento y no recibe ese mensaje ni los que siguen.</p>
            </div>
            <label className={exitCard}>
              <input type="checkbox" checked disabled className="mt-0.5" />
              <span>
                <span className="block font-semibold text-ink">Cambia de etapa del CRM</span>
                <span className="block text-xs text-ink-muted">Siempre activo: si lo mueves o avanza a otra etapa, ya no se le escribe.</span>
              </span>
            </label>
            <label className={exitCard}>
              <input type="checkbox" checked={stopOnReply} onChange={(e) => setStopOnReply(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="block font-semibold text-ink">Responde o escribe algo</span>
                <span className="block text-xs text-ink-muted">Si el cliente contesta, se pausa el siguiente envío y atiende tu equipo o la IA.</span>
              </span>
            </label>
            <label className={exitCard}>
              <input type="checkbox" checked={stopOnAppointment} onChange={(e) => setStopOnAppointment(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="block font-semibold text-ink">Agenda una cita</span>
                <span className="block text-xs text-ink-muted">Ya consiguió lo que buscaba: deja de recibir seguimientos.</span>
              </span>
            </label>
            <div className={`${exitCard} flex-wrap`}>
              <input id="recipe-tag-on" type="checkbox" checked={stopTagOn} onChange={(e) => setStopTagOn(e.target.checked)} className="mt-0.5" />
              <label htmlFor="recipe-tag-on" className="min-w-0 flex-1 cursor-pointer">
                <span className="block font-semibold text-ink">Recibe una etiqueta</span>
                <span className="block text-xs text-ink-muted">Por ejemplo «Compró» o «No interesado».</span>
              </label>
              {stopTagOn && (
                <input aria-label="Etiqueta que detiene el seguimiento" value={stopTag} onChange={(e) => setStopTag(e.target.value)} maxLength={40} placeholder="Escribe la etiqueta" className={`${fieldClass} w-full`} />
              )}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Opciones</p>
            <label className={exitCard}>
              <input type="checkbox" checked={quietHours} onChange={(e) => setQuietHours(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="block font-semibold text-ink">Enviar solo de 8 am a 6 pm</span>
                <span className="block text-xs text-ink-muted">Fuera de ese horario, espera a la mañana siguiente.</span>
              </span>
            </label>
            <div className="space-y-1.5">
              <label htmlFor="recipe-move" className="text-sm font-semibold text-ink">
                Al terminar, mover el contacto a <span className="font-normal text-ink-muted">(opcional)</span>
              </label>
              <select id="recipe-move" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={inputClass}>
                <option value="">No moverlo</option>
                {stages
                  .filter((s) => s.id !== stageId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.pipelineName}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-xl border border-border px-3 py-2 text-xs leading-relaxed text-ink-muted">
          Ojo: la agenda ya manda por su cuenta un aviso el día anterior y otro una hora antes de cada cita. Estos recordatorios se suman a esos.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-[#d03b3b]/40 bg-[#d03b3b]/10 px-4 py-3 text-sm text-ink">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className={smallButton}>
          Cancelar
        </button>
        <button type="submit" disabled={pending} className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50">
          {pending ? "Activando…" : "Crear y activar"}
        </button>
      </div>
    </form>
  );
}
