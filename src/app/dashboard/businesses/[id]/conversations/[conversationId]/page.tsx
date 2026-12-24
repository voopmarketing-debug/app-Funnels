import "../../chats.css";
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

  const [stagesRaw, approvedTemplates] = await Promise.all([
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

  return (
    <FitHeight>
      <div className="ch-marco mx-auto h-[calc(100dvh-8rem)] max-w-[120rem] max-md:overflow-hidden max-md:rounded-[22px] md:h-full md:!p-0">
        <div className="ch-panel ch-chat ch-claro">
          <ConversationThread
            businessId={id}
            conversationId={conversationId}
            customerName={conversation.customerName}
            customerPhone={conversation.customerPhone}
            aiPaused={conversation.aiPaused}
            needsHuman={!!conversation.needsHumanAt}
            messages={conversation.messages}
            templates={approvedTemplates}
            windowOpen={isReplyWindowOpen(conversation.messages)}
            mobileBackHref={`/dashboard/businesses/${id}/conversaciones`}
          />
        </div>
        <LeadDetailPanel
          businessId={id}
          conversationId={conversationId}
          customerPhone={conversation.customerPhone}
          customerName={conversation.customerName}
          customerEmail={conversation.customerEmail}
          tags={conversation.tags}
          notes={conversation.notes}
          appointmentAt={conversation.appointmentAt}
          appointmentNote={conversation.appointmentNote}
          stageId={conversation.stageId}
          pipelines={pipelines}
          messageCount={conversation.messages.filter((m) => !m.content.startsWith("[ERROR INTERNO")).length}
        />
      </div>
    </FitHeight>
  );
}
