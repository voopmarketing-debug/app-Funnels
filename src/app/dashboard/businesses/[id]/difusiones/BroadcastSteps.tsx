"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { getBroadcastUsageForDialog, sendBroadcast } from "@/lib/actions";
import { broadcastTitle, formatBroadcastWhen, people } from "@/lib/broadcastSummary";
import { WHATSAPP_MARKETING_MESSAGE_COST_USD } from "@/lib/constants";
import type { PipelineOption } from "@/lib/crmPipelines";
import { bodyWithExamples, type TagKey } from "@/lib/templateTags";
import { askConfirm } from "@/components/ConfirmHost";
import { Icon, type IconName } from "@/components/Icon";
import "./difusiones.css";

export type BroadcastTemplate = { id: string; name: string; bodyText: string; tags: TagKey[] | null; imageUrl: string | null };

/** A filtered group from the CRM: replaces the group picker with exactly those contacts. */
export type BroadcastAudience = { ids: string[]; label: string };

/** Values a repeated broadcast starts with (each is checked against what still exists). */
export type BroadcastInitial = { templateId?: string; pipelineId?: string; stageId?: string };

export type BroadcastStepsData = {
  businessId: string;
  pipelines: PipelineOption[];
  templates: BroadcastTemplate[];
  /** Contacts that would really get it, per stage. */
  stageCounts: Record<string, number>;
};

type Outcome = { title: string; text: string };

// "2026-11-30T10:00" in the browser's own time zone, the format a datetime-local field wants.
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Step({ n, icon, title, hint, tone, children }: { n: number; icon: IconName; title: string; hint: string; tone: "gris" | "lima"; children: React.ReactNode }) {
  return (
    <section className={`pn-card pn-${tone} df-paso`} aria-label={title}>
      <div className="df-paso-t">
        <span className="pn-ico" data-tono={tone === "lima" ? "negro" : undefined}>
          <Icon name={icon} size={20} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
        <b aria-hidden="true">{n}</b>
      </div>
      {children}
    </section>
  );
}

/** A broadcast in three questions: who, what and when. The same piece on the Difusiones page and in the CRM's window. */
export function BroadcastSteps({ businessId, pipelines, templates, stageCounts, audience = null, initial, onDone }: BroadcastStepsData & { audience?: BroadcastAudience | null; initial?: BroadcastInitial; /** The window closes itself; on the page the steps start over. */ onDone?: () => void }) {
  const count = (id: string) => stageCounts[id] ?? 0;
  const funnelCount = (p: PipelineOption) => p.stages.reduce((n, s) => n + count(s.id), 0);
  const several = pipelines.length > 1;

  // "all", "p:<funnel>" or "s:<stage>".
  const [group, setGroup] = useState(() => {
    if (initial?.stageId && pipelines.some((p) => p.stages.some((s) => s.id === initial.stageId))) return `s:${initial.stageId}`;
    if (several && initial?.pipelineId && pipelines.some((p) => p.id === initial.pipelineId)) return `p:${initial.pipelineId}`;
    return "all";
  });
  const [templateId, setTemplateId] = useState(() => (templates.some((t) => t.id === initial?.templateId) ? initial!.templateId! : ""));
  // Null = "send now"; otherwise the date being chosen.
  const [later, setLater] = useState<{ value: string; min: string } | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getBroadcastUsageForDialog(businessId)
      .then((u) => !cancelled && setUsage(u))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [businessId, outcome]);

  const template = templates.find((t) => t.id === templateId) ?? null;
  const total = audience
    ? audience.ids.length
    : group === "all"
      ? pipelines.reduce((n, p) => n + funnelCount(p), 0)
      : group.startsWith("p:")
        ? funnelCount(pipelines.find((p) => `p:${p.id}` === group)!)
        : count(group.slice(2));
  const left = usage?.limit != null ? Math.max(0, usage.limit - usage.used) : null;
  const over = left !== null && total > left;
  const cost = `US$${(total * WHATSAPP_MARKETING_MESSAGE_COST_USD).toFixed(2)}`;
  const date = later?.value ? new Date(later.value) : null;
  const dateOk = !!date && !Number.isNaN(date.getTime()) && later!.value >= later!.min;
  const missing = total === 0 ? "Elige un grupo que tenga contactos." : over ? "Elige un grupo más pequeño." : !template ? "Elige primero el mensaje." : null;

  function send(scheduledAt: Date | null) {
    setError(null);
    const data = new FormData();
    data.set("templateId", templateId);
    if (scheduledAt) data.set("scheduledAt", scheduledAt.toISOString());
    if (audience) {
      data.set("conversationIds", JSON.stringify(audience.ids));
      data.set("audienceLabel", audience.label);
    } else {
      data.set("pipelineId", group.startsWith("p:") ? group.slice(2) : "all");
      data.set("stageId", group.startsWith("s:") ? group.slice(2) : "all");
    }
    start(async () => {
      try {
        const r = await sendBroadcast(businessId, data);
        if ("error" in r) return setError(r.error);
        if (r.scheduledAt) return setOutcome({ title: "Quedó programada", text: `Le llegará a ${people(r.totalRecipients)} el ${formatBroadcastWhen(new Date(r.scheduledAt))}` });
        if (r.sentCount === 0) return setError("WhatsApp no aceptó ningún mensaje. En Difusiones ves el motivo de cada uno.");
        setOutcome({
          title: "Mensaje enviado",
          text: r.failedCount > 0 ? `Se envió a ${r.sentCount.toLocaleString("es-CO")} de ${people(r.totalRecipients)}. En el detalle ves por qué faltaron.` : `Se envió a ${people(r.sentCount)}.`,
        });
      } catch {
        setError("No se pudo enviar. Inténtalo de nuevo.");
      }
    });
  }

  async function sendNow() {
    const ok = await askConfirm({
      title: `¿Enviar a ${people(total)}?`,
      message: `Les llega ahora mismo "${broadcastTitle(template!.name, "")}" por WhatsApp. Meta cobra cerca de ${cost}.`,
      confirmLabel: "Sí, enviar",
    });
    if (ok) send(null);
  }

  function openLater() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    setLater({ value: toLocalInput(tomorrow), min: toLocalInput(new Date(Date.now() + 5 * 60_000)) });
  }

  return (
    <div className="df-pasos">
      <Step n={1} icon="person" title="¿A quién?" hint={audience ? "Los contactos que filtraste." : "Elige un grupo de clientes."} tone="gris">
        {audience ? (
          <p className="df-grupo">{audience.label}</p>
        ) : (
          <select className="df-elige" aria-label="Grupo de clientes" value={group} onChange={(e) => setGroup(e.target.value)} disabled={pending}>
            <option value="all">Todos mis contactos</option>
            {pipelines.map((p) => (
              <optgroup key={p.id} label={several ? p.name : "Solo una etapa"}>
                {several && (
                  <option value={`p:${p.id}`} disabled={funnelCount(p) === 0}>
                    Todo {p.name} ({funnelCount(p)})
                  </option>
                )}
                {p.stages.map((s) => (
                  <option key={s.id} value={`s:${s.id}`} disabled={count(s.id) === 0}>
                    {s.name} ({count(s.id)})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
        <p className="df-cuantos">
          <b>{total.toLocaleString("es-CO")}</b> {total === 1 ? "persona lo recibe" : "personas lo reciben"}
        </p>
        {left !== null && (
          <p className="df-nota" data-mal={over ? "" : undefined}>
            {over ? `Te quedan ${left.toLocaleString("es-CO")} envíos este mes. Elige un grupo más pequeño.` : `Te quedan ${left.toLocaleString("es-CO")} de ${usage!.limit!.toLocaleString("es-CO")} envíos este mes.`}
          </p>
        )}
      </Step>

      <Step n={2} icon="chat" title="¿Qué les dices?" hint="Elige un mensaje aprobado por Meta." tone="gris">
        {templates.length === 0 ? (
          <div className="df-sin">
            <p>Aún no tienes mensajes aprobados. Escribe uno y Meta lo revisa.</p>
            <Link href={`/dashboard/businesses/${businessId}/templates`} className="pn-btn" data-tono="blanco">
              Crear mensaje
            </Link>
          </div>
        ) : (
          <>
            <select className="df-elige" aria-label="Mensaje" value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={pending}>
              <option value="" disabled>
                Elige un mensaje
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {broadcastTitle(t.name, "")}
                </option>
              ))}
            </select>
            {template && (
              <div className="df-globo" role="group" aria-label="Así lo reciben" tabIndex={0}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {template.imageUrl && <img src={template.imageUrl} alt="" />}
                <p>{bodyWithExamples(template.bodyText, template.tags)}</p>
              </div>
            )}
            {!!template?.tags?.length && <p className="df-nota">El nombre y los datos cambian según cada persona.</p>}
          </>
        )}
      </Step>

      <Step n={3} icon="send" title="¿Cuándo?" hint="Ahora mismo o el día que quieras." tone="lima">
        {outcome ? (
          <div className="df-listo" role="status">
            <Icon name="check" size={22} />
            <h3>{outcome.title}</h3>
            <p>{outcome.text}</p>
            <button
              type="button"
              className="pn-btn df-negro"
              onClick={() => {
                if (onDone) return onDone();
                setOutcome(null);
                setTemplateId("");
                setLater(null);
              }}
            >
              {onDone ? "Listo" : "Enviar otro mensaje"}
            </button>
          </div>
        ) : (
          <>
            {later && (
              <label className="df-fecha">
                <span>Día y hora</span>
                <input type="datetime-local" className="df-elige" value={later.value} min={later.min} onChange={(e) => setLater({ ...later, value: e.target.value })} disabled={pending} />
              </label>
            )}
            <div className="df-botones">
              {later ? (
                <>
                  <button type="button" className="pn-btn df-negro" disabled={!!missing || !dateOk || pending} onClick={() => send(date)}>
                    <Icon name="calendar" size={17} />
                    {pending ? "Programando…" : "Programar envío"}
                  </button>
                  <button type="button" className="pn-btn" data-tono="blanco" disabled={pending} onClick={() => setLater(null)}>
                    Mejor ahora
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="pn-btn df-negro" disabled={!!missing || pending} onClick={sendNow}>
                    <Icon name="send" size={17} />
                    {pending ? "Enviando…" : "Enviar ahora"}
                  </button>
                  <button type="button" className="pn-btn" data-tono="blanco" disabled={!!missing || pending} onClick={openLater}>
                    <Icon name="calendar" size={17} />
                    Programar
                  </button>
                </>
              )}
            </div>
            {error ? (
              <p className="df-error" role="alert">
                {error}
              </p>
            ) : (
              <p className="df-nota">{pending && !later ? "No cierres esta página hasta que termine." : (missing ?? (later && !dateOk ? "Elige una hora que aún no haya pasado." : `Meta cobra cerca de ${cost} por este envío.`))}</p>
            )}
          </>
        )}
      </Step>
    </div>
  );
}
