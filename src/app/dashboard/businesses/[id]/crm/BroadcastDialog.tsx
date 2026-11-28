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
  stages,
  templates,
  stageCounts,
  totalConversations,
  audience = null,
  triggerLabel = "Difusión",
  triggerClassName = "rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent",
}: {
  businessId: string;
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

      <dialog
        ref={dialogRef}
        onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
        className="fl-card-hero w-full max-w-md p-0"
      >
        <BroadcastDialogContent
          key={formKey}
          businessId={businessId}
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

function CloseX({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar"
      title="Cerrar"
      className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

function BroadcastDialogContent({
  businessId,
  stages,
  templates,
  stageCounts,
  totalConversations,
  audience,
  onClose,
}: {
  businessId: string;
  stages: { id: string; name: string }[];
  templates: BroadcastTemplate[];
  stageCounts: Record<string, number>;
  totalConversations: number;
  audience: BroadcastAudience | null;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"free" | "template">("free");
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id);
  const [stageId, setStageId] = useState("all");
  const recipientCount = audience ? audience.ids.length : stageId === "all" ? totalConversations : (stageCounts[stageId] ?? 0);
  const estimatedCost = recipientCount * WHATSAPP_MARKETING_MESSAGE_COST_USD;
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

  if (state.result) {
    return (
      <div className="relative space-y-4 p-6">
        <CloseX onClose={onClose} />
        <div className="space-y-1 pr-8">
          <h2 className="text-lg font-bold text-ink">Difusión enviada</h2>
          <p className="text-sm text-ink-muted">
            {state.result.sentCount} de {state.result.totalRecipients} mensajes entregados.
            {state.result.failedCount > 0 && (
              <>
                {" "}
                {state.result.failedCount} no se pudieron enviar — lo más probable es que esos contactos llevan más
                de 24 horas sin escribirte (regla de WhatsApp: solo deja mandar mensajes libres dentro de esa
                ventana).
              </>
            )}
          </p>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="relative space-y-4 p-6">
      <CloseX onClose={onClose} />
      <div className="space-y-1 pr-8">
        <h2 className="text-lg font-bold text-ink">Mensaje de difusión</h2>
        <p className="text-sm text-ink-muted">
          {audience ? "Se envía a los contactos que filtraste." : "Se envía a todos los contactos de la etapa que elijas, o de todo el pipeline."} WhatsApp solo permite
          mensajes libres a quien te escribió en las últimas 24 horas — a los demás puede que no les llegue.
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="stageId" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
          Destinatarios
        </label>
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
            value={stageId}
            onChange={(e) => setStageId(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
          >
            <option value="all">Todo el pipeline ({totalConversations})</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({stageCounts[s.id] ?? 0})
              </option>
            ))}
          </select>
        )}
        <p className="text-[13px] text-ink-faint">
          {recipientCount} {recipientCount === 1 ? "destinatario" : "destinatarios"}
          {mode === "template" &&
            recipientCount > 0 &&
            ` — costo estimado de Meta: ~$${estimatedCost.toFixed(2)} USD ($${WHATSAPP_MARKETING_MESSAGE_COST_USD} USD/mensaje, tarifa de plantillas de marketing en Colombia — puede variar según tu cuenta).`}
        </p>
        {usage?.limit != null && left !== null && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[12px]">
              <span className="text-ink-muted">Envíos masivos este mes</span>
              <span className={`font-semibold ${overQuota || usage.used / usage.limit >= 0.8 ? "text-[var(--status-warn)]" : "text-ink"}`}>
                {usage.used.toLocaleString("es-CO")} de {usage.limit.toLocaleString("es-CO")}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border">
              <div
                className={`h-full rounded-full ${usage.used / usage.limit >= 0.8 ? "bg-[var(--status-warn)]" : "bg-accent"}`}
                style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }}
              />
            </div>
            {overQuota ? (
              <p className="text-[12px] text-[var(--status-warn)]">
                Te quedan {left.toLocaleString("es-CO")} envíos este mes. Elige un grupo más pequeño o escríbenos para ampliarlo.
              </p>
            ) : (
              usage.used / usage.limit >= 0.8 && (
                <p className="text-[12px] text-[var(--status-warn)]">Vas en más del 80 % de tus envíos del mes. Se renuevan el día 1.</p>
              )
            )}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <span className="fl-mono text-xs tracking-wide text-ink-muted uppercase">Tipo de envío</span>
        <div className="flex gap-1 rounded-md border border-border bg-background p-1">
          <button
            type="button"
            onClick={() => setMode("free")}
            className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold transition ${
              mode === "free" ? "bg-accent text-accent-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            Mensaje libre
          </button>
          <button
            type="button"
            onClick={() => setMode("template")}
            className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold transition ${
              mode === "template" ? "bg-accent text-accent-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            Plantilla aprobada
          </button>
        </div>
        <p className="text-[13px] text-ink-faint">
          {mode === "free"
            ? "Solo les llega a quienes te escribieron en las últimas 24 horas."
            : "Le llega a todos, incluso contactos fríos — pero el texto es fijo, no se puede editar aquí."}
        </p>
      </div>

      {mode === "free" ? (
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="message" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
              Mensaje
            </label>
            <textarea
              id="message"
              name="message"
              rows={4}
              placeholder="Escribe el mensaje que van a recibir..."
              className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="file" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
              Foto o PDF (opcional)
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept="image/*,application/pdf"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-ink outline-none file:mr-2 file:rounded file:border-0 file:bg-accent file:px-2 file:py-1 file:text-xs file:font-semibold file:text-accent-ink"
            />
            <p className="text-[13px] text-ink-faint">
              Se manda como foto/documento con el mensaje de arriba como pie de foto. Fotos hasta 5 MB, PDFs hasta 20 MB.
            </p>
          </div>
          <div className="space-y-1">
            <label htmlFor="ctaUrl" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
              Link a medir (opcional)
            </label>
            <input
              id="ctaUrl"
              name="ctaUrl"
              type="text"
              placeholder="https://tu-sitio.com/promo"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
            />
            <p className="text-[13px] text-ink-faint">
              Si lo pones, se agrega al final del mensaje como un link propio — así sabrás cuántos y quiénes le dieron
              clic (lo ves en la pestaña Difusiones).
            </p>
          </div>
        </div>
      ) : templates.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-ink-muted">
          Todavía no tienes plantillas aprobadas por Meta. Créalas y espera su aprobación en{" "}
          <span className="fl-mono text-ink">Plantillas</span> (en la página del negocio).
        </p>
      ) : (
        <div className="space-y-1">
          <label htmlFor="templateId" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
            Plantilla
          </label>
          <select
            id="templateId"
            name="templateId"
            required
            defaultValue={templates[0].id}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <p className="rounded-md border border-border bg-background px-3 py-2 text-xs text-ink-muted">
            {templates.find((t) => t.id === selectedTemplateId)?.bodyText ?? templates[0].bodyText}
          </p>
        </div>
      )}

      {state.error && <p className="text-sm text-error">{state.error}</p>}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-border-strong px-4 py-2 text-sm font-medium text-ink transition hover:border-accent"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isPending || overQuota}
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
        >
          {isPending ? "Enviando..." : "Enviar difusión"}
        </button>
      </div>
    </form>
  );
}
