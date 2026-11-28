"use client";

import { useState } from "react";
import Link from "next/link";
import { stageStyle } from "@/lib/crmStages";
import { contactInitial, contactLabel, formatPhone } from "@/lib/contactDisplay";
import { DownloadCsvButton } from "@/components/DownloadCsvButton";
import type { CrmStage, CrmConversation } from "./CrmBoard";
import { useListTimeFormatter } from "./crm/crmDisplay";
import type { PipelineOption } from "@/lib/crmPipelines";
import { StagePicker } from "./StagePicker";
import { useStageMove } from "./useStageMove";

function csvDate(iso: string | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

// Kommo-style contacts list: one clean row per contact, the CSV export
// always matches what's on screen (i.e. respects the active filters).
export function ContactsTable({
  businessId,
  stages,
  conversations,
  pipelines,
  currentPipelineId,
}: {
  businessId: string;
  stages: CrmStage[];
  conversations: CrmConversation[];
  pipelines: PipelineOption[];
  currentPipelineId: string;
}) {
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const formatTime = useListTimeFormatter();
  const { move, moveMany, pending, overlay } = useStageMove({ businessId, pipelines, currentPipelineId });
  // Checked contacts, for moving several at once. Only ids still on screen count (filters can hide some).
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const visibleIds = conversations.map((c) => c.id);
  const selected = visibleIds.filter((id) => picked.has(id));
  const allSelected = visibleIds.length > 0 && selected.length === visibleIds.length;
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-2">
      <div className="flex min-h-9 items-center justify-end gap-2">
        {selected.length > 0 && (
          <div className="mr-auto flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-1 text-sm">
            <span className="font-semibold text-ink">
              {selected.length} {selected.length === 1 ? "seleccionado" : "seleccionados"}
            </span>
            <StagePicker
              pipelines={pipelines}
              onPick={(stageId) => {
                moveMany(selected, stageId);
                setPicked(new Set());
              }}
              disabled={pending}
              title="Mover seleccionados a otro embudo o etapa"
              className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60"
            >
              Mover a…
            </StagePicker>
            <button type="button" onClick={() => setPicked(new Set())} className="text-xs font-semibold text-ink-muted hover:text-ink">
              Quitar
            </button>
          </div>
        )}
        <DownloadCsvButton
          filename="contactos"
          headers={["Nombre", "Teléfono", "Correo", "Etapa", "Etiquetas", "Creado", "Última actividad"]}
          rows={conversations.map((c) => [
            c.customerName ?? "",
            c.customerPhone,
            c.customerEmail ?? "",
            stageById.get(c.stageId)?.name ?? "",
            (c.tags ?? []).join(", "),
            csvDate(c.createdAt),
            csvDate(c.lastMessageAt),
          ])}
        />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="w-10 py-3 pl-4">
                <input
                  type="checkbox"
                  aria-label="Seleccionar todos"
                  checked={allSelected}
                  onChange={() => setPicked(allSelected ? new Set() : new Set(visibleIds))}
                  className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                />
              </th>
              <th className="px-4 py-3">Contacto</th>
              <th className="px-4 py-3">Teléfono</th>
              <th className="px-4 py-3">Etapa</th>
              <th className="px-4 py-3">Etiquetas</th>
              <th className="px-4 py-3 text-right">Última actividad</th>
            </tr>
          </thead>
          <tbody>
            {conversations.map((c) => {
              const stage = stageById.get(c.stageId);
              const style = stage ? stageStyle(stage.position) : null;
              const tags = c.tags ?? [];
              return (
                <tr key={c.id} className="border-b border-border/70 transition last:border-0 hover:bg-surface-2/60">
                  <td className="w-10 py-2.5 pl-4">
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar ${contactLabel(c.customerName, c.customerPhone)}`}
                      checked={picked.has(c.id)}
                      onChange={() => toggle(c.id)}
                      className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${c.id}`} className="group flex items-center gap-3">
                      <span className="fl-mono flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface-2 text-[12px] font-bold text-ink-muted">
                        {contactInitial(c.customerName, c.customerPhone).slice(0, 2)}
                      </span>
                      <span className="min-w-0">
                        <span className={`block truncate text-ink group-hover:text-accent ${c.unreadCount > 0 ? "font-bold" : "font-semibold"}`}>
                          {contactLabel(c.customerName, c.customerPhone)}
                        </span>
                        {c.customerEmail && <span className="block truncate text-xs text-ink-faint">{c.customerEmail}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="fl-mono whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">{formatPhone(c.customerPhone)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <StagePicker
                      pipelines={pipelines}
                      currentStageId={c.stageId}
                      onPick={(stageId) => move(c.id, stageId, c.stageId)}
                      disabled={pending}
                      title={`Mover ${contactLabel(c.customerName, c.customerPhone)} a otra etapa o embudo`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-ink transition hover:bg-border"
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${style ? style.dot : "bg-ink-faint"}`} />
                      {stage?.name ?? "Mover a…"}
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-ink-faint" aria-hidden="true">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </StagePicker>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {tags.slice(0, 3).map((t) => (
                        <span key={t} className="rounded border border-border px-1.5 py-0.5 text-[11px] text-ink-muted">
                          {t}
                        </span>
                      ))}
                      {tags.length > 3 && <span className="text-[11px] text-ink-faint">+{tags.length - 3}</span>}
                      {tags.length === 0 && <span className="text-xs text-ink-faint">—</span>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-ink-muted">{formatTime(c.lastMessageAt)}</td>
                </tr>
              );
            })}
            {conversations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">
                  No hay contactos con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {overlay}
    </div>
  );
}
