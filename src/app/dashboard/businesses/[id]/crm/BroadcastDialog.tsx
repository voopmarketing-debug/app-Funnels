"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { getBroadcastUsageForDialog, sendBroadcast, type BroadcastResult } from "@/lib/actions";
import { WHATSAPP_MARKETING_MESSAGE_COST_USD } from "@/lib/constants";

type DialogState = { error: string | null; result: Exclude<BroadcastResult, { error: string }> | null };
const INITIAL_STATE: DialogState = { error: null, result: null };

// Entry point for mass-messaging: opens a dialog to pick a pipeline stage
// (or all of it) and compose one message sent to every matching contact.
type BroadcastTemplate = { id: string; name: string; bodyText: string };

// A filtered audience from the CRM's "Buscar y filtrar" — replaces the
// stage picker with exactly those contacts.
export type BroadcastAudience = { ids: string[]; label: string };

export function BroadcastDialog({
  businessId,
  businessName,
  stages,
  templates,
  stageCounts,
  totalConversations,
  audience = null,
  triggerLabel = "Nueva difusión",
  triggerClassName = "rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent",
}: {
  businessId: string;
  businessName?: string;
  stages: { id: string; name: string }[];
  templates: BroadcastTemplate[];
  stageCounts: Record<string, number>;
  totalConversations: number;
  audience?: BroadcastAudience | null;
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((k) => k + 1);
          dialogRef.current?.showModal();
        }}
        className={triggerClassName}
      >
        {triggerLabel}
      </button>

      {/* The whole screen, like Kommo's editor: steps on the left, the phone preview on the right. */}
      <dialog ref={dialogRef} className="m-0 h-dvh max-h-none w-screen max-w-none bg-background p-0 text-ink backdrop:bg-black/60">
        <BroadcastDialogContent
          key={formKey}
          businessId={businessId}
          businessName={businessName}
          stages={stages}
          templates={templates}
          stageCounts={stageCounts}
          totalConversations={totalConversations}
          audience={audience}
          onClose={() => dialogRef.current?.close()}
        />
      </dialog>
    </>
  );
}

type Step = "dest" | "canal" | "contenido" | "launch";

function Check({ done }: { done: boolean }) {
  return (
    <span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full ${done ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink-faint"}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

function StepCard({ step, open, onToggle, title, summary, done, children }: { step: Step; open: boolean; onToggle: (s: Step) => void; title: string; summary: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={`rounded-xl border bg-surface transition ${open ? "border-accent/60" : "border-border"}`}>
      <button type="button" onClick={() => onToggle(step)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-4 text-left">
        <Check done={done} />
        <span className="w-28 flex-none text-sm font-bold text-ink">{title}</span>
        <span className={`min-w-0 flex-1 truncate text-sm ${done ? "text-ink-muted" : "text-ink-faint"}`}>{open ? "" : summary}</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`flex-none text-ink-faint transition ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && <div className="space-y-3 px-4 pb-4 pl-[3.25rem]">{children}</div>}
    </section>
  );
}

function BroadcastDialogContent({
  businessId,
  businessName,
  stages,
  templates,
  stageCounts,
  totalConversations,
  audience,
  onClose,
}: {
  businessId: string;
  businessName?: string;
  stages: { id: string; name: string }[];
  templates: BroadcastTemplate[];
  stageCounts: Record<string, number>;
  totalConversations: number;
  audience: BroadcastAudience | null;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<Step>("dest");
  const [templateId, setTemplateId] = useState<string>("");
  const [stageId, setStageId] = useState("all");
  const template = templates.find((t) => t.id === templateId) ?? null;
  const recipientCount = audience ? audience.ids.length : stageId === "all" ? totalConversations : (stageCounts[stageId] ?? 0);
  const estimatedCost = recipientCount * WHATSAPP_MARKETING_MESSAGE_COST_USD;
  const audienceName = audience ? audience.label : stageId === "all" ? "Todos los contactos" : (stages.find((s) => s.id === stageId)?.name ?? "");
  const [usage, setUsage] = useState<{ used: number; limit: number | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    getBroadcastUsageForDialog(businessId)
      .then((u) => !cancelled && setUsage(u))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [businessId]);
  const left = usage?.limit != null ? Math.max(0, usage.limit - usage.used) : null;
  const overQuota = left !== null && recipientCount > left;
  const [state, formAction, isPending] = useActionState<DialogState, FormData>(async (_prev, formData) => {
    try {
      const result = await sendBroadcast(businessId, formData);
      if ("error" in result) return { error: result.error, result: null };
      return { error: null, result };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "No se pudo enviar la difusión", result: null };
    }
  }, INITIAL_STATE);
  const canSend = !!template && recipientCount > 0 && !overQuota && !isPending;
  const today = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());

  if (state.result) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <Check done />
        <h2 className="text-xl font-bold text-ink">Difusión enviada</h2>
        <p className="max-w-md text-sm text-ink-muted">
          {state.result.sentCount} de {state.result.totalRecipients} mensajes enviados.
          {state.result.failedCount > 0 && ` ${state.result.failedCount} no se pudieron enviar.`}
        </p>
        <button type="button" onClick={onClose} className="rounded-md bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
          Listo
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex h-full flex-col">
      <header className="flex flex-none items-center gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-ink">Difusión ({today})</h2>
        <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition hover:text-ink">
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!canSend}
          className="rounded-md bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
        >
          {isPending ? "Enviando..." : "Enviar ahora"}
        </button>
        <button type="button" onClick={onClose} aria-label="Cerrar" title="Cerrar" className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="grid min-h-0 flex-1 gap-0 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_24rem] lg:overflow-hidden">
        <div className="space-y-3 p-4 sm:p-6 lg:overflow-y-auto">
          <div className="mx-auto w-full max-w-2xl space-y-3">
            <StepCard step="dest" open={open === "dest"} onToggle={setOpen} title="Destinatarios" summary={`${audienceName} · ${recipientCount}`} done={recipientCount > 0}>
              {audience ? (
                <div className="rounded-md border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-ink">
                  <input type="hidden" name="conversationIds" value={JSON.stringify(audience.ids)} />
                  <input type="hidden" name="audienceLabel" value={audience.label} />
                  Contactos filtrados: <span className="font-semibold">{audience.label}</span>
                </div>
              ) : (
                <select
                  id="stageId"
                  name="stageId"
                  aria-label="Destinatarios"
                  value={stageId}
                  onChange={(e) => setStageId(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
                >
                  <option value="all">Todos los contactos ({totalConversations})</option>
                  {stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({stageCounts[s.id] ?? 0})
                    </option>
                  ))}
                </select>
              )}
              <p className="text-sm text-ink-muted">
                {recipientCount} {recipientCount === 1 ? "destinatario" : "destinatarios"}
              </p>
              {usage?.limit != null && left !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-ink-muted">Envíos masivos este mes</span>
                    <span className={`font-semibold ${overQuota || usage.used / usage.limit >= 0.8 ? "text-[var(--status-warn)]" : "text-ink"}`}>
                      {usage.used.toLocaleString("es-CO")} de {usage.limit.toLocaleString("es-CO")}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-border">
                    <div className={`h-full rounded-full ${usage.used / usage.limit >= 0.8 ? "bg-[var(--status-warn)]" : "bg-accent"}`} style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }} />
                  </div>
                  {overQuota && <p className="text-[12px] text-[var(--status-warn)]">Te quedan {left.toLocaleString("es-CO")} envíos este mes. Elige un grupo más pequeño.</p>}
                </div>
              )}
              <button type="button" onClick={() => setOpen("contenido")} className="text-sm font-semibold text-accent hover:underline">
                Siguiente
              </button>
            </StepCard>

            <StepCard step="canal" open={open === "canal"} onToggle={setOpen} title="Canal" summary={`WhatsApp${businessName ? ` · ${businessName}` : ""}`} done>
              <p className="text-sm text-ink-muted">WhatsApp{businessName ? ` · ${businessName}` : " Business"}</p>
            </StepCard>

            <StepCard step="contenido" open={open === "contenido"} onToggle={setOpen} title="Contenido" summary={template ? template.name : "Añade tu contenido"} done={!!template}>
              {templates.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-3 py-3 text-sm text-ink-muted">
                  Aún no tienes plantillas aprobadas por Meta.{" "}
                  <a href={`/dashboard/businesses/${businessId}/templates`} className="font-semibold text-accent hover:underline">
                    Crear una plantilla
                  </a>
                </p>
              ) : (
                <>
                  <label htmlFor="templateId" className="text-sm text-ink-muted">
                    Plantilla
                  </label>
                  <select
                    id="templateId"
                    name="templateId"
                    required
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
                  >
                    <option value="" disabled>
                      Elige una plantilla
                    </option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </StepCard>

            <StepCard step="launch" open={open === "launch"} onToggle={setOpen} title="Lanzamiento" summary="Inmediatamente" done>
              <p className="text-sm text-ink-muted">Se envía en cuanto toques «Enviar ahora».</p>
            </StepCard>

            {state.error && <p className="text-sm text-error">{state.error}</p>}
          </div>
        </div>

        <aside className="border-t border-border bg-surface-2/40 p-4 sm:p-6 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <h3 className="text-sm font-bold text-ink">Tu difusión</h3>
          <dl className="mt-2 space-y-0.5 text-sm text-ink-muted">
            <div className="flex justify-between gap-2">
              <dt>Destinatarios</dt>
              <dd className="font-semibold text-ink">{recipientCount}</dd>
            </div>
            {template && recipientCount > 0 && (
              <div className="flex justify-between gap-2">
                <dt>Costo estimado</dt>
                <dd className="font-semibold text-ink" title={`$${WHATSAPP_MARKETING_MESSAGE_COST_USD} USD por mensaje (tarifa de Meta para marketing en Colombia; puede variar)`}>
                  ~${estimatedCost.toFixed(2)} USD
                </dd>
              </div>
            )}
          </dl>
          <PhonePreview text={template?.bodyText ?? null} />
        </aside>
      </div>
    </form>
  );
}

function PhonePreview({ text }: { text: string | null }) {
  return (
    <div className="mx-auto mt-4 w-[16.5rem] rounded-[2rem] border-[6px] border-ink/80 bg-surface p-1 shadow-xl">
      <div className="flex h-[27rem] flex-col overflow-hidden rounded-[1.5rem] bg-[#e9e1d4]">
        <div className="flex flex-none items-center gap-2 bg-[#128c7e] px-3 py-2 text-white">
          <span className="h-6 w-6 rounded-full bg-white/30" aria-hidden="true" />
          <span className="text-xs font-semibold">Tu negocio</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {text ? (
            <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-sm bg-[#d9fdd3] px-2.5 py-1.5 text-[12px] leading-snug text-[#111b21] shadow-sm">
              <p className="whitespace-pre-wrap break-words">{text}</p>
              <p className="mt-1 text-right text-[10px] text-[#667781]">ahora</p>
            </div>
          ) : (
            <p className="mt-8 text-center text-xs text-[#667781]">Elige una plantilla para ver cómo la reciben.</p>
          )}
        </div>
      </div>
    </div>
  );
}
