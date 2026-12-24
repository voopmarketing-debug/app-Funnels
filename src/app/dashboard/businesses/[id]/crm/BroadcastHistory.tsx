import { BroadcastList, type BroadcastListItem } from "../difusiones/BroadcastList";
import { BroadcastReportPanel } from "../difusiones/BroadcastReportPanel";
import { CancelScheduledButton } from "./CancelScheduledButton";
import { BroadcastDialog } from "./BroadcastDialog";
import type { PipelineOption } from "@/lib/crmPipelines";

export type BroadcastRow = {
  id: string;
  message: string;
  stageName: string | null;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  delivered: number;
  read: number;
  failedAfterSend: number;
  ctaUrl: string | null;
  clickCount: number;
  createdAt: Date;
  completedAt: Date | null;
  creatorName: string | null;
  status: string;
  scheduledAt: Date | null;
  /** Who and what it went to, to repeat it from "Duplicar". */
  repeat: { templateId: string; pipelineId: string | null; stageId: string | null; conversationIds: string[] | null; audienceLabel: string | null } | null;
};

/** What the "Nueva difusión" dialog needs, so every row can open it already filled in. */
export type BroadcastDialogData = {
  businessName: string;
  pipelines: PipelineOption[];
  defaultPipelineId: string;
  templates: { id: string; name: string; bodyText: string }[];
  stageCounts: Record<string, number>;
  totalConversations: number;
};

const TZ = "America/Bogota";

export function formatBroadcastDateTime(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

/** "recordatorio_cita" → "Recordatorio cita"; without a template, how the message starts. */
export function broadcastTitle(templateName: string | null, message: string): string {
  if (templateName) {
    const text = templateName.replace(/[_-]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const line = message.replace(/\s+/g, " ").trim();
  return line.length > 48 ? `${line.slice(0, 47).replace(/[\s.,;:¿¡]+$/, "")}…` : line || "Difusión";
}

function when(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

/**
 * Difusiones: the list on the left and the report of the chosen one beside it. On a phone the list comes first and
 * the report opens on its own page (`selectedId`: the address names a broadcast).
 */
export function BroadcastDesk({ businessId, broadcasts, dialog, selectedId }: { businessId: string; broadcasts: BroadcastRow[]; dialog: BroadcastDialogData; selectedId?: string }) {
  const nameOf = new Map(dialog.templates.map((t) => [t.id, t.name]));
  const titleOf = (b: BroadcastRow) => broadcastTitle(b.repeat ? (nameOf.get(b.repeat.templateId) ?? null) : null, b.message);
  const scheduled = broadcasts.filter((b) => b.status === "SCHEDULED").sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0));
  const rest = broadcasts.filter((b) => b.status !== "SCHEDULED");
  const ordered = [...scheduled, ...rest];
  const shownId = selectedId ?? rest[0]?.id ?? scheduled[0]?.id;
  const row = ordered.find((b) => b.id === shownId);

  const items: BroadcastListItem[] = ordered.map((b) => ({
    id: b.id,
    title: titleOf(b),
    when: b.status === "SCHEDULED" && b.scheduledAt ? when(b.scheduledAt) : when(b.createdAt),
    state: b.status === "SCHEDULED" ? "Programada" : b.status === "SENDING" ? "Enviándose" : b.status === "FAILED" ? "Falló" : null,
    failed: b.status === "FAILED",
    text: b.message,
  }));

  return (
    <div className="df-mesa" data-abierta={selectedId ? "" : undefined}>
      <BroadcastList businessId={businessId} items={items} selectedId={shownId} />
      {shownId && (
        <BroadcastReportPanel
          businessId={businessId}
          broadcastId={shownId}
          title={row ? titleOf(row) : undefined}
          actions={
            row && (
              <>
                {row.repeat && (
                  <BroadcastDialog
                    businessId={businessId}
                    {...dialog}
                    audience={row.repeat.conversationIds?.length ? { ids: row.repeat.conversationIds, label: row.repeat.audienceLabel ?? "Contactos elegidos" } : null}
                    initial={{ templateId: row.repeat.templateId, pipelineId: row.repeat.pipelineId ?? undefined, stageId: row.repeat.stageId ?? undefined }}
                    triggerLabel="Duplicar"
                    triggerTitle="Duplicar difusión"
                    triggerClassName="pn-btn"
                  />
                )}
                {row.status === "SCHEDULED" && <CancelScheduledButton businessId={businessId} broadcastId={row.id} />}
              </>
            )
          }
        />
      )}
    </div>
  );
}
