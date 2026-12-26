import { BroadcastList, type BroadcastListItem } from "../difusiones/BroadcastList";
import { BroadcastReportPanel } from "../difusiones/BroadcastReportPanel";
import { BroadcastSteps, type BroadcastStepsData } from "../difusiones/BroadcastSteps";
import type { BroadcastReply } from "@/lib/broadcastReplies";
import { broadcastSummary, broadcastTitle, formatBroadcastWhen } from "@/lib/broadcastSummary";
import { CancelScheduledButton } from "./CancelScheduledButton";
import { BroadcastDialog } from "./BroadcastDialog";

export type BroadcastRow = {
  id: string;
  message: string;
  totalRecipients: number;
  sentCount: number;
  delivered: number;
  replies: BroadcastReply[];
  createdAt: Date;
  status: string;
  failReason: string | null;
  scheduledAt: Date | null;
  /** Who and what it went to, to repeat it. */
  repeat: { templateId: string; pipelineId: string | null; stageId: string | null; conversationIds: string[] | null; audienceLabel: string | null } | null;
};

/** Difusiones: a new one in three steps and, below, each one already sent told in a sentence. With `selectedId`, its detail. */
export function BroadcastDesk({ data, broadcasts, selectedId }: { data: BroadcastStepsData; broadcasts: BroadcastRow[]; selectedId?: string }) {
  const { businessId } = data;
  const nameOf = new Map(data.templates.map((t) => [t.id, t.name]));
  const titleOf = (b: BroadcastRow) => broadcastTitle(b.repeat ? (nameOf.get(b.repeat.templateId) ?? null) : null, b.message);
  const again = (b: BroadcastRow, label: string) =>
    b.repeat && (
      <BroadcastDialog
        {...data}
        title={label}
        audience={b.repeat.conversationIds?.length ? { ids: b.repeat.conversationIds, label: b.repeat.audienceLabel ?? "Contactos elegidos" } : null}
        initial={{ templateId: b.repeat.templateId, pipelineId: b.repeat.pipelineId ?? undefined, stageId: b.repeat.stageId ?? undefined }}
        triggerLabel={label}
      />
    );

  if (selectedId) {
    const row = broadcasts.find((b) => b.id === selectedId);
    return (
      <BroadcastReportPanel
        businessId={businessId}
        broadcastId={selectedId}
        title={row ? titleOf(row) : undefined}
        actions={
          row && (
            <>
              {row.status === "SCHEDULED" && <CancelScheduledButton businessId={businessId} broadcastId={row.id} />}
              {again(row, "Repetir envío")}
            </>
          )
        }
      />
    );
  }

  const item = (b: BroadcastRow): BroadcastListItem => {
    const summary = broadcastSummary({ status: b.status, total: b.totalRecipients, sent: b.sentCount, delivered: b.delivered, replied: b.replies.length, failReason: b.failReason });
    return {
      id: b.id,
      title: titleOf(b),
      when: formatBroadcastWhen(b.status === "SCHEDULED" && b.scheduledAt ? b.scheduledAt : b.createdAt),
      ...summary,
      faces: b.replies.slice(0, 4),
      text: b.message,
      action: b.status === "SCHEDULED" ? <CancelScheduledButton businessId={businessId} broadcastId={b.id} /> : b.status === "FAILED" ? (again(b, "Volver a intentar") ?? undefined) : undefined,
    };
  };
  const scheduled = broadcasts.filter((b) => b.status === "SCHEDULED").sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0));
  const sent = broadcasts.filter((b) => b.status !== "SCHEDULED");

  return (
    <>
      <BroadcastSteps {...data} />
      {scheduled.length > 0 && <BroadcastList businessId={businessId} title="Programadas" items={scheduled.map(item)} />}
      {sent.length > 0 && <BroadcastList businessId={businessId} title="Lo que ya enviaste" items={sent.map(item)} />}
      {broadcasts.length === 0 && <p className="df-primera">Cuando envíes el primero, aquí verás a quién le llegó y quién te respondió.</p>}
    </>
  );
}
