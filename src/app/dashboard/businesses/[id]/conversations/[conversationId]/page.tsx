import { notFound } from "next/navigation";
import { FitHeight } from "../../crm/FitHeight";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isReplyWindowOpen } from "@/lib/messageWindow";
import type { PipelineOption } from "@/lib/crmPipelines";
import { ConversationThread } from "../../ConversationThread";
import { LeadDetailPanel } from "../../LeadDetailPanel";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string; conversationId: string }>;
}) {
  const { id, conversationId } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
  });
  if (!membership) notFound();

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, businessId: id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation) notFound();

  const [business, stagesRaw, approvedTemplates] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id }, select: { name: true } }),
    prisma.pipelineStage.findMany({
      where: { businessId: id },
      orderBy: [{ pipeline: { position: "asc" } }, { position: "asc" }],
      include: { pipeline: { select: { name: true, isDefault: true } } },
    }),
    prisma.messageTemplate.findMany({
      where: { businessId: id, status: "APPROVED" },
      select: { id: true, name: true, bodyText: true },
      orderBy: { name: "asc" },
    }),
  ]);
  // Every stage across every embudo (funnel) this business has — grouped by
  // embudo in the dropdown (see StageSelector) since two different embudos
  // can have same-named stages (e.g. both have "Nuevo").
  const pipelineMap = new Map<string, PipelineOption>();
  for (const s of stagesRaw) {
    const p = pipelineMap.get(s.pipelineId) ?? { id: s.pipelineId, name: s.pipeline.name, isDefault: s.pipeline.isDefault, stages: [] };
    p.stages.push({ id: s.id, name: s.name, position: s.position });
    pipelineMap.set(s.pipelineId, p);
  }
  const pipelines = Array.from(pipelineMap.values());
  const current = stagesRaw.find((s) => s.id === conversation.stageId);
  const sameFunnel = current ? stagesRaw.filter((s) => s.pipelineId === current.pipelineId) : [];
  const stageProgress = current
    ? {
        name: current.name,
        index: sameFunnel.findIndex((s) => s.id === current.id),
        total: sameFunnel.length,
        pipelineName: current.pipeline.name,
      }
    : null;

  return (
    <FitHeight>
      <div className="fl-card mx-auto flex h-[calc(100dvh-8rem)] max-w-[120rem] overflow-hidden md:h-full">
        <div className="flex min-w-0 flex-1 flex-col">
          <ConversationThread
            businessId={id}
            conversationId={conversationId}
            businessName={business.name}
            customerName={conversation.customerName}
            customerEmail={conversation.customerEmail}
            customerPhone={conversation.customerPhone}
            aiPaused={conversation.aiPaused}
            needsHuman={!!conversation.needsHumanAt}
            stageId={conversation.stageId}
            pipelines={pipelines}
            messages={conversation.messages}
            templates={approvedTemplates}
            windowOpen={isReplyWindowOpen(conversation.messages)}
            mobileBackHref={`/dashboard/businesses/${id}/conversaciones`}
          />
        </div>
        {/* Desktop-only third column: on a phone the chat takes the whole screen. */}
        <div className="hidden min-h-0 md:flex">
          <LeadDetailPanel
            businessId={id}
            conversationId={conversationId}
            customerPhone={conversation.customerPhone}
            customerName={conversation.customerName}
            customerEmail={conversation.customerEmail}
            aiPaused={conversation.aiPaused}
            tags={conversation.tags}
            notes={conversation.notes}
            appointmentAt={conversation.appointmentAt}
            appointmentNote={conversation.appointmentNote}
            stage={stageProgress}
          />
        </div>
      </div>
    </FitHeight>
  );
}
