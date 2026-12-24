"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { Switch } from "@/app/dashboard/Switch";
import { Icon } from "@/components/Icon";
import { FlowDrawing } from "./FlowDrawing";
import { askConfirm } from "@/components/ConfirmHost";
import { createAutomation, deleteAutomation, duplicateAutomation, setAutomationEnabled } from "@/lib/automations/automationActions";

export type AutomationRow = {
  id: string;
  name: string;
  enabled: boolean;
  triggers: string[];
  launches: number;
  completed: number;
  active: number;
  /** What the flow has produced (see lib/automations/results.ts). */
  contacts: number;
  replied: number;
  sent: number;
  read: number;
  clicks: number;
  /** Built from a ready-made automation. */
  recipe?: string | null;
};

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.min(100, Math.round((part / whole) * 100))}%` : "—");
const num = (n: number) => n.toLocaleString("es-CO");
type Result = { ok: true; id?: string } | { ok: false; error: string };

/** "Desde cero": asks for the name and opens the editor. */
export function NewFlowButton({ businessId }: { businessId: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="pn-btn" onClick={() => dialog.current?.showModal()}>
        <Icon name="plus" size={16} />
        Desde cero
      </button>
      <dialog ref={dialog} className="pn-dialogo">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const res = await createAutomation(businessId, name);
              if (!res.ok) return setError(res.error);
              if (res.id) router.push(`/dashboard/businesses/${businessId}/automatizaciones/${res.id}`);
            });
          }}
        >
          <h2>Flujo desde cero</h2>
          <label htmlFor="new-automation">¿Cómo se llama?</label>
          <input id="new-automation" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ej. Bienvenida a chats nuevos" />
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="pn-btn" onClick={() => dialog.current?.close()}>
              Cancelar
            </button>
            <button type="submit" className="pn-btn pn-btn-lima" disabled={pending || !name.trim()}>
              {pending ? "Creando…" : "Crear flujo"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function AutomationList({ businessId, rows, canEdit, whatsappConnected }: { businessId: string; rows: AutomationRow[]; canEdit: boolean; whatsappConnected: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const base = `/dashboard/businesses/${businessId}/automatizaciones`;

  const run = (id: string, action: () => Promise<Result>) => {
    setError(null);
    setBusy(id);
    startTransition(async () => {
      const res = await action();
      setBusy(null);
      if (!res.ok) return setError(res.error);
      router.refresh();
    });
  };

  if (rows.length === 0)
    return (
      <EmptyState scene="flujo" title="Todavía no tienes flujos">
        Un flujo responde solo: da la bienvenida, pide datos, ofrece citas y le escribe a quien dejó de contestar. Cuéntanos arriba qué quieres o elige una plantilla.
      </EmptyState>
    );

  return (
    <div className="grid gap-3">
      {error && (
        <p role="alert" className="pn-card pn-coral">
          {error}
        </p>
      )}
      <ul className="au-flujos">
        {rows.map((r, i) => {
          const light = r.enabled;
          return (
            <li key={r.id} className={`pn-card ${light ? (i % 2 === 0 ? "pn-lima" : "pn-gris") : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <h3>
                  <Link href={`${base}/${r.id}`}>{r.name}</Link>
                </h3>
                <Switch
                  on={r.enabled}
                  label={`${r.enabled ? "Apagar" : "Encender"} el flujo ${r.name}`}
                  title={!r.enabled && !whatsappConnected ? "Conecta tu WhatsApp para encender flujos" : undefined}
                  disabled={!canEdit || busy === r.id || (!r.enabled && !whatsappConnected)}
                  onClick={() => run(r.id, () => setAutomationEnabled(businessId, r.id, !r.enabled))}
                />
              </div>
              <p className="au-disparo" title={r.triggers.join(" · ")}>
                {r.triggers.length === 0 ? "Sin disparador" : r.triggers.join(" · ")}
              </p>
              <Link href={`${base}/${r.id}`} aria-hidden="true" tabIndex={-1} className="au-flujo-d">
                <FlowDrawing tone={light ? "claro" : "oscuro"} />
              </Link>
              <div className="au-flujo-pie">
                <Link href={`${base}/${r.id}/resultados`} title="Ver resultados">
                  <span>
                    <b>{num(r.contacts)}</b> entraron
                  </span>
                  <span title={`${num(r.replied)} de ${num(r.contacts)}`}>
                    <b>{percent(r.replied, r.contacts)}</b> respondió
                  </span>
                  <span title={`${num(r.completed)} de ${num(r.launches)} veces`}>
                    <b>{percent(r.completed, r.launches)}</b> terminó
                  </span>
                </Link>
                <MoreMenu label={`Opciones de ${r.name}`} small>
                  <Link href={`${base}/${r.id}/resultados`} className="pn-op">
                    Ver resultados
                  </Link>
                  <Link href={`${base}/${r.id}`} className="pn-op">
                    {canEdit ? "Editar flujo" : "Ver flujo"}
                  </Link>
                  {canEdit && (
                    <>
                      <button type="button" className="pn-op" disabled={busy === r.id} onClick={() => run(r.id, () => duplicateAutomation(businessId, r.id))}>
                        Duplicar
                      </button>
                      <button
                        type="button"
                        className="pn-op"
                        data-tono="coral"
                        disabled={busy === r.id}
                        onClick={async () => {
                          const sure = await askConfirm({
                            title: "Borrar flujo",
                            message: `Se borra «${r.name}» y los chats que estén dentro de él vuelven a la IA. No se puede deshacer.`,
                            confirmLabel: "Borrar",
                            tone: "danger",
                          });
                          if (sure) run(r.id, () => deleteAutomation(businessId, r.id));
                        }}
                      >
                        Borrar
                      </button>
                    </>
                  )}
                </MoreMenu>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
