import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { contactLabel, formatPhone } from "@/lib/contactDisplay";
import { readBroadcastError } from "@/lib/broadcastRunner";
import { broadcastReplies } from "@/lib/broadcastReplies";
import { broadcastTitle, formatBroadcastWhen, people } from "@/lib/broadcastSummary";
import { PageHead } from "@/app/dashboard/PageHead";
import { BroadcastReport, type ReportRow, type ReportStatus } from "./BroadcastReport";

/** One broadcast: how far it got, who answered, and the message as the customer sees it. The page checks the access. */
export async function BroadcastReportPanel({ businessId, broadcastId, title, actions }: { businessId: string; broadcastId: string; title?: string; actions?: ReactNode }) {
  const broadcast = await prisma.broadcast.findFirst({ where: { id: broadcastId, businessId } });
  if (!broadcast) notFound();

  const [business, creator, sentMessages, stages] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: broadcast.createdByUserId }, select: { name: true, email: true } }),
    prisma.message.findMany({
      where: { broadcastId: broadcast.id },
      select: { conversationId: true, deliveryStatus: true, deliveryError: true },
    }),
    prisma.pipelineStage.findMany({ where: { businessId }, include: { pipeline: { select: { name: true } } } }),
  ]);

  // Everyone the broadcast was aimed at: the send log (also lists those that failed at send) plus whoever has a message.
  const log = Array.isArray(broadcast.resultLog) ? (broadcast.resultLog as { conversationId: string; ok: boolean; error?: string }[]) : [];
  const failedAtSend = new Map(log.filter((l) => !l.ok).map((l) => [l.conversationId, l.error ?? null]));
  const msgByConv = new Map(sentMessages.map((m) => [m.conversationId, m]));
  const conversationIds = Array.from(new Set([...log.map((l) => l.conversationId), ...sentMessages.map((m) => m.conversationId)]));

  const [conversations, replies] = await Promise.all([
    prisma.conversation.findMany({
      where: { businessId, id: { in: conversationIds } },
      select: { id: true, customerName: true, customerPhone: true, stageId: true },
    }),
    broadcastReplies(businessId, [broadcast.id]),
  ]);
  const repliedIds = new Set((replies.get(broadcast.id) ?? []).map((r) => r.conversationId));
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const multiPipeline = new Set(stages.map((s) => s.pipelineId)).size > 1;

  const rows: ReportRow[] = conversations.map((c) => {
    const msg = msgByConv.get(c.id);
    let status: ReportStatus = "no_enviado";
    if (msg) {
      status = msg.deliveryStatus === "read" ? "leido" : msg.deliveryStatus === "delivered" ? "entregado" : msg.deliveryStatus === "failed" ? "fallido" : "enviado";
    }
    const stage = stageById.get(c.stageId);
    return {
      conversationId: c.id,
      name: contactLabel(c.customerName, c.customerPhone),
      phone: formatPhone(c.customerPhone),
      stageName: stage ? (multiPipeline ? `${stage.pipeline.name} · ${stage.name}` : stage.name) : "—",
      status,
      replied: repliedIds.has(c.id),
      error: msg?.deliveryError ?? failedAtSend.get(c.id) ?? null,
    };
  });

  const audience = broadcast.audienceLabel ?? (broadcast.stageId ? (stageById.get(broadcast.stageId)?.name ?? "Una etapa") : "Todos los contactos");
  const failReason = broadcast.status === "FAILED" ? readBroadcastError(broadcast.scheduleParams) : null;

  const startedAt = broadcast.status === "SCHEDULED" && broadcast.scheduledAt ? broadcast.scheduledAt : broadcast.createdAt;

  const waiting = broadcast.status === "SCHEDULED" || broadcast.status === "SENDING";

  return (
    <>
      <PageHead title={title ?? broadcastTitle(null, broadcast.message)} sub={`${formatBroadcastWhen(startedAt)}, grupo: ${audience}`} back={{ href: `/dashboard/businesses/${businessId}/difusiones`, label: "Difusiones" }}>
        {actions}
      </PageHead>
      <div className="df-detalle">
        <div className="df-informe">
          {failReason && <p className="pn-card pn-coral">No se envió. {failReason}</p>}
          {waiting ? (
            <p className="pn-card pn-gris">
              {broadcast.status === "SCHEDULED" ? "Le llegará a " : "Se está enviando a "}
              {people(broadcast.totalRecipients)}. Aquí verás quién lo recibe, lo lee y te responde.
            </p>
          ) : (
            <BroadcastReport key={broadcast.id} businessId={businessId} rows={rows} clicks={broadcast.ctaUrl ? broadcast.clickCount : null} />
          )}
        </div>
        <aside className="pn-card pn-gris df-mensaje">
          <h2 className="pn-t">Así lo reciben</h2>
          <div className="df-globo">
            <p>{broadcast.message}</p>
            {broadcast.mediaFilename && <p className="df-adjunto">Adjunto: {broadcast.mediaFilename}</p>}
          </div>
          <dl>
            <div>
              <dt>Sale desde</dt>
              <dd>{business?.name}</dd>
            </div>
            <div>
              <dt>Lo envió</dt>
              <dd>{creator?.name?.trim() || creator?.email || "Alguien de tu equipo"}</dd>
            </div>
            {broadcast.ctaUrl && (
              <div>
                <dt>Link medido</dt>
                <dd className="break-all">{broadcast.ctaUrl}</dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </>
  );
}
