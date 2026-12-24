import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { contactLabel, formatPhone } from "@/lib/contactDisplay";
import { broadcastName, formatBroadcastDateTime } from "../../crm/BroadcastHistory";
import { BroadcastReport, type ReportRow, type ReportStatus } from "./BroadcastReport";

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-b border-border/70 pb-3 sm:border-b-0 sm:pb-0">
      <p className="text-xs text-ink-muted">{label}</p>
      <div className="mt-1 text-sm text-ink">{children}</div>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string; broadcastId: string }> }) {
  const { id, broadcastId } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({ where: { userId_businessId: { userId: session.user.id, businessId: id } } });
  if (!membership) notFound();

  const broadcast = await prisma.broadcast.findFirst({ where: { id: broadcastId, businessId: id } });
  if (!broadcast) notFound();

  const [business, creator, sentMessages, stages] = await Promise.all([
    prisma.business.findUnique({ where: { id }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: broadcast.createdByUserId }, select: { name: true, email: true } }),
    prisma.message.findMany({
      where: { broadcastId: broadcast.id },
      select: { conversationId: true, deliveryStatus: true, deliveryError: true },
    }),
    prisma.pipelineStage.findMany({ where: { businessId: id }, include: { pipeline: { select: { name: true } } } }),
  ]);

  // Everyone the broadcast was aimed at: the send log (also lists those that failed at send) plus whoever has a message.
  const log = Array.isArray(broadcast.resultLog) ? (broadcast.resultLog as { conversationId: string; ok: boolean; error?: string }[]) : [];
  const failedAtSend = new Map(log.filter((l) => !l.ok).map((l) => [l.conversationId, l.error ?? null]));
  const msgByConv = new Map(sentMessages.map((m) => [m.conversationId, m]));
  const conversationIds = Array.from(new Set([...log.map((l) => l.conversationId), ...sentMessages.map((m) => m.conversationId)]));

  const [conversations, replies] = await Promise.all([
    prisma.conversation.findMany({
      where: { businessId: id, id: { in: conversationIds } },
      select: { id: true, customerName: true, customerPhone: true, stageId: true },
    }),
    prisma.message.findMany({
      where: { conversationId: { in: conversationIds }, role: "CUSTOMER", createdAt: { gt: broadcast.createdAt } },
      select: { conversationId: true },
      distinct: ["conversationId"],
    }),
  ]);
  const repliedIds = new Set(replies.map((r) => r.conversationId));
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
  const statusLabel = { SCHEDULED: "Programada", SENDING: "Enviándose", FAILED: "Falló", SENT: "Terminado" }[broadcast.status] ?? "Terminado";
  const failReason = broadcast.status === "FAILED" && broadcast.scheduleParams && typeof broadcast.scheduleParams === "object" ? String((broadcast.scheduleParams as Record<string, unknown>).error ?? "") : "";

  return (
    <div className="mx-auto max-w-[120rem] space-y-5">
      <div>
        <Link href={`/dashboard/businesses/${id}/difusiones`} className="text-sm text-ink-muted underline hover:text-ink">
          ← Difusiones
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{broadcastName(broadcast.createdAt)}</h1>
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${broadcast.status === "SENT" ? "bg-accent/15 text-ink" : broadcast.status === "FAILED" ? "bg-error/15 text-error" : "bg-surface-2 text-ink-muted"}`}>{statusLabel}</span>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <h2 className="mb-4 text-base font-bold text-ink">Vista general</h2>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Item label="Horario de envío">
            {broadcast.status === "SCHEDULED" && broadcast.scheduledAt ? formatBroadcastDateTime(broadcast.scheduledAt) : formatBroadcastDateTime(broadcast.createdAt)}
            {broadcast.completedAt ? ` – ${formatBroadcastDateTime(broadcast.completedAt)}` : ""}
          </Item>
          <Item label="Destinatarios">{audience}</Item>
          <Item label="Canal">WhatsApp · {business?.name}</Item>
          <Item label="Contactos">{broadcast.totalRecipients}</Item>
          <Item label="Creada por">{creator?.name?.trim() || creator?.email || "—"}</Item>
          {broadcast.ctaUrl && (
            <Item label="Link medido">
              <span className="break-all">{broadcast.ctaUrl}</span>
            </Item>
          )}
        </div>
        <div className="mt-4 border-t border-border pt-4">
          <p className="text-xs text-ink-muted">Mensaje</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{broadcast.message}</p>
          {broadcast.mediaFilename && <p className="mt-2 text-xs text-ink-muted">Adjunto: {broadcast.mediaFilename}</p>}
          {failReason && <p className="mt-3 text-sm text-error">No se envió: {failReason}</p>}
        </div>
      </section>

      <BroadcastReport businessId={id} rows={rows} ctaUrl={broadcast.ctaUrl} clickCount={broadcast.clickCount} />
    </div>
  );
}
