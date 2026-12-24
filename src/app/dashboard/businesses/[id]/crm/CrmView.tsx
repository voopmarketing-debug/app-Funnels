import "./crm.css";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { isReplyWindowOpen } from "@/lib/messageWindow";
import { PipelineManager } from "../PipelineManager";
import { CrmWorkspace } from "./CrmWorkspace";
import { PipelineSettingsButton } from "./PipelineSettingsButton";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { CrmTabs } from "./CrmTabs";
import { PipelineSwitcher } from "./PipelineSwitcher";
import { ConversationSplitView } from "./ConversationSplitView";
import { BroadcastDialog } from "./BroadcastDialog";
import { readBroadcastParams } from "@/lib/broadcastRunner";
import { ChannelSwitch } from "../conversaciones/ChannelSwitch";
import { getContactUsage } from "@/lib/crmLimits";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { ImportContactsDialog } from "./ImportContactsDialog";
import { ContactFormDialog } from "../ContactFormDialog";
import { BroadcastDesk, type BroadcastRow } from "./BroadcastHistory";
import { AgentSwitcher } from "../AgentSwitcher";
import "../difusiones/difusiones.css";
import { PageHead } from "@/app/dashboard/PageHead";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { CrmLivePoller } from "./CrmLivePoller";
import { FitHeight } from "./FitHeight";
import { PipelineAiToggle } from "./PipelineAiToggle";

export type CrmSection = "crm" | "conversaciones" | "difusiones";

// One server view behind three pages: Conversaciones (the chat inbox),
// CRM (Tablero + Lista) and Difusiones (broadcasts). They share the data
// loading below; each page only decides which part of it to show.
export async function CrmView({
  id,
  section,
  query,
  broadcastId,
}: {
  id: string;
  section: CrmSection;
  query: { tab?: string; conv?: string; pipeline?: string; archivados?: string };
  /** Difusiones: the one whose report is open. */
  broadcastId?: string;
}) {
  const { tab: tabParam, conv, pipeline: pipelineParam } = query;
  const tab = section === "conversaciones" ? "chat" : section === "difusiones" ? "broadcasts" : tabParam === "list" ? "list" : "board";
  // Archived contacts are hidden everywhere except the Lista's "Ver archivados".
  const archivedView = section === "crm" && tab === "list" && query.archivados === "1";

  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
  });
  if (!membership) notFound();

  // A business can have several embudos (funnels) — e.g. one per
  // salesperson, all sharing the same WhatsApp number but each working their
  // own board. Everything below (board/list/chat/broadcast/stage editor) is
  // scoped to whichever one is selected via PipelineSwitcher, defaulting to
  // the "principal" one every new inbound conversation lands in.
  const allPipelines = await prisma.pipeline.findMany({
    where: { businessId: id },
    orderBy: { position: "asc" },
    include: { stages: { orderBy: { position: "asc" } } },
  });
  const selectedPipeline =
    allPipelines.find((p) => p.id === pipelineParam) ?? allPipelines.find((p) => p.isDefault) ?? allPipelines[0];

  const contactUsage = await getContactUsage(id);
  // Which social channels can be picked next to WhatsApp (Conversaciones).
  const social = section === "conversaciones" ? await prisma.socialConnection.findUnique({ where: { businessId: id }, select: { fbPageId: true, igUserId: true } }) : null;
  const [business, conversations, accessibleBusinesses, approvedTemplates, stageCounts, totalConversations] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id }, select: { name: true } }),
    prisma.conversation.findMany({
      where: {
        businessId: id,
        stage: { pipelineId: selectedPipeline.id },
        archivedAt: archivedView ? { not: null } : null,
        // The chat list only shows real conversations — contacts added by
        // hand or imported from a CSV have no messages yet and would bury
        // the actual chats (they're in Lista/Tablero, and open in the chat
        // view once they write or get a template).
        ...(tab === "chat" && { messages: { some: {} } }),
      },
      orderBy: { lastMessageAt: "desc" },
      // Lista is the contacts directory (and its CSV export), so it gets a
      // much larger window than the chat list and the board.
      take: tab === "list" ? 2000 : tab === "board" ? 500 : 50,
      select: {
        id: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        stageId: true,
        lastMessageAt: true,
        lastReadAt: true,
        createdAt: true,
        tags: true,
        appointmentAt: true,
        aiPaused: true,
        messagesPausedAt: true,
        archivedAt: true,
        needsHumanAt: true,
      },
    }),
    prisma.membership.findMany({
      where: { userId: session.user.id },
      include: { business: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.messageTemplate.findMany({
      where: { businessId: id, status: "APPROVED" },
      select: { id: true, name: true, bodyText: true },
      orderBy: { name: "asc" },
    }),
    // How many contacts a broadcast would actually reach per stage — same
    // scope sendBroadcast itself queries (businessId + stageId, no pipeline
    // filter — "Todo el pipeline" in BroadcastDialog really means every
    // conversation on this business, matching that action's own behavior).
    prisma.conversation.groupBy({ by: ["stageId"], where: { businessId: id, messagesPausedAt: null }, _count: { _all: true } }),
    prisma.conversation.count({ where: { businessId: id, archivedAt: null } }),
  ]);
  const stages = selectedPipeline.stages;
  // Every embudo with its stages, so a contact can be moved to any of them.
  const pipelineOptions = allPipelines.map((p) => ({
    id: p.id,
    name: p.name,
    isDefault: p.isDefault,
    stages: p.stages.map((s) => ({ id: s.id, name: s.name, position: s.position })),
  }));
  const stageCountMap = Object.fromEntries(stageCounts.map((s) => [s.stageId, s._count._all]));

  // WhatsApp-style unread badge: count each conversation's CUSTOMER
  // messages newer than its lastReadAt (null = never opened, so everything
  // counts). Bounded to the last 60 days — a chat nobody's opened in longer
  // than that doesn't need an exact count, just "unread".
  const sixtyDaysAgo = new Date();
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
  const recentCustomerMessages = await prisma.message.findMany({
    where: { conversationId: { in: conversations.map((c) => c.id) }, role: "CUSTOMER", createdAt: { gte: sixtyDaysAgo } },
    select: { conversationId: true, createdAt: true },
  });
  const unreadCountByConversation = new Map<string, number>();
  for (const m of recentCustomerMessages) {
    const conversation = conversations.find((c) => c.id === m.conversationId);
    if (conversation && (!conversation.lastReadAt || m.createdAt > conversation.lastReadAt)) {
      unreadCountByConversation.set(m.conversationId, (unreadCountByConversation.get(m.conversationId) ?? 0) + 1);
    }
  }

  // Last message of each chat for the list's preview line ("IA: Claro, …"),
  // like Kommo/WhatsApp — only the chat tab shows it.
  // DISTINCT ON in SQL — Prisma's `distinct` would pull every message of
  // every listed chat into memory first, too much for the 2,000-row Lista.
  const conversationIds = conversations.map((c) => c.id);
  const lastMessages =
    tab !== "broadcasts" && conversationIds.length > 0
      ? await prisma.$queryRaw<
          { conversationId: string; content: string; role: "AGENT" | "CUSTOMER"; sentByHuman: boolean; mediaType: string | null }[]
        >`SELECT DISTINCT ON ("conversationId") "conversationId", LEFT("content", 160) AS "content", "role", "sentByHuman", "mediaType"
          FROM "Message"
          WHERE "conversationId" IN (${Prisma.join(conversationIds)})
          ORDER BY "conversationId", "createdAt" DESC`
      : [];
  const lastMessageByConversation = new Map(
    lastMessages.map((m) => [
      m.conversationId,
      {
        content: m.content.slice(0, 160),
        from: m.role === "CUSTOMER" ? ("customer" as const) : m.sentByHuman ? ("human" as const) : ("ai" as const),
        mediaType: m.mediaType,
      },
    ]),
  );

  const conversationSummaries = conversations.map((c) => ({
    id: c.id,
    customerName: c.customerName,
    customerEmail: c.customerEmail,
    customerPhone: c.customerPhone,
    stageId: c.stageId,
    lastMessageAt: c.lastMessageAt.toISOString(),
    unreadCount: unreadCountByConversation.get(c.id) ?? 0,
    lastMessage: lastMessageByConversation.get(c.id) ?? null,
    createdAt: c.createdAt.toISOString(),
    tags: c.tags,
    appointmentAt: c.appointmentAt?.toISOString() ?? null,
    aiPaused: c.aiPaused,
    messagesPaused: !!c.messagesPausedAt,
    archived: !!c.archivedAt,
    needsHuman: !!c.needsHumanAt,
  }));

  // Only queried when the Difusiones tab is actually open — every other tab
  // doesn't need this, so it stays out of the main Promise.all above.
  let broadcastsView: BroadcastRow[] = [];
  if (tab === "broadcasts") {
    const stageNameById = new Map(allPipelines.flatMap((p) => p.stages).map((s) => [s.id, s.name]));
    const broadcasts = await prisma.broadcast.findMany({
      where: { businessId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        message: true,
        stageId: true,
        audienceLabel: true,
        totalRecipients: true,
        sentCount: true,
        failedCount: true,
        ctaUrl: true,
        clickCount: true,
        createdAt: true,
        completedAt: true,
        createdByUserId: true,
        status: true,
        scheduledAt: true,
        scheduleParams: true,
      },
    });
    const creators = await prisma.user.findMany({
      where: { id: { in: Array.from(new Set(broadcasts.map((b) => b.createdByUserId))) } },
      select: { id: true, name: true, email: true },
    });
    const creatorById = new Map(creators.map((u) => [u.id, u.name?.trim() || u.email]));
    const deliveryStats = await prisma.message.groupBy({
      by: ["broadcastId", "deliveryStatus"],
      where: { broadcastId: { in: broadcasts.map((b) => b.id) } },
      _count: { _all: true },
    });
    const deliveryByBroadcast = new Map(broadcasts.map((b) => [b.id, { delivered: 0, read: 0, failedAfterSend: 0 }]));
    for (const row of deliveryStats) {
      const bucket = row.broadcastId ? deliveryByBroadcast.get(row.broadcastId) : undefined;
      if (!bucket) continue;
      const count = row._count._all;
      // "Entregados" is cumulative (read implies it was delivered first),
      // same convention WhatsApp's own double-check marks use.
      if (row.deliveryStatus === "read") {
        bucket.read += count;
        bucket.delivered += count;
      } else if (row.deliveryStatus === "delivered") {
        bucket.delivered += count;
      } else if (row.deliveryStatus === "failed") {
        bucket.failedAfterSend += count;
      }
    }
    broadcastsView = broadcasts.map((b) => ({
      id: b.id,
      message: b.message,
      stageName: b.audienceLabel ?? (b.stageId ? (stageNameById.get(b.stageId) ?? null) : null),
      totalRecipients: b.totalRecipients,
      sentCount: b.sentCount,
      failedCount: b.failedCount,
      ...(deliveryByBroadcast.get(b.id) ?? { delivered: 0, read: 0, failedAfterSend: 0 }),
      ctaUrl: b.ctaUrl,
      clickCount: b.clickCount,
      createdAt: b.createdAt,
      completedAt: b.completedAt,
      creatorName: creatorById.get(b.createdByUserId) ?? null,
      status: b.status,
      scheduledAt: b.scheduledAt,
      repeat: (() => {
        const params = readBroadcastParams(b.scheduleParams);
        return params ? { ...params, audienceLabel: b.audienceLabel } : null;
      })(),
    }));
  }

  let selectedConversation = null;
  if (tab === "chat" && conv) {
    const full = await prisma.conversation.findFirst({
      where: { id: conv, businessId: id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (full) {
      selectedConversation = {
        customerName: full.customerName,
        customerEmail: full.customerEmail,
        customerPhone: full.customerPhone,
        aiPaused: full.aiPaused,
        needsHuman: !!full.needsHumanAt,
        stageId: full.stageId,
        tags: full.tags,
        notes: full.notes,
        appointmentAt: full.appointmentAt,
        appointmentNote: full.appointmentNote,
        messages: full.messages,
        windowOpen: isReplyWindowOpen(full.messages),
      };

      // Opening the chat is what "read" means here — matches WhatsApp: the
      // badge/highlight clears the moment you look at the conversation, not
      // when you reply to it. Zero it in the already-computed map too, so
      // this same render doesn't still show the stale badge for the chat
      // that's open right now.
      await prisma.conversation.update({ where: { id: full.id }, data: { lastReadAt: new Date() } });
      unreadCountByConversation.delete(full.id);
      const row = conversationSummaries.find((c) => c.id === full.id);
      if (row) row.unreadCount = 0;
    }
  }

  // On a phone, an open chat takes the whole screen (WhatsApp-style) — the
  // page title, embudo editor and tabs are hidden until you go back to the
  // list with the chat's own ‹ button. Desktop keeps everything visible.
  const hideChromeOnMobile = tab === "chat" && !!selectedConversation ? "hidden md:block" : "";

  const title = section === "difusiones" ? "Difusiones" : "Conversaciones";

  // CRM (Tablero / Lista): the whole screen, like Kommo. One toolbar and the board below it: no title, no
  // explanation, no back link. Funnel, its AI switch and the views on the left; search and the actions on the right.
  if (section === "crm" && (tab === "board" || tab === "list")) {
    const usageWarning =
      contactUsage.limit !== null && contactUsage.status !== "good"
        ? contactUsage.status === "critical"
          ? `Llegaste al máximo de ${contactUsage.limit.toLocaleString("es-CO")} contactos de tu plan: ya no puedes agregar ni importar más.`
          : `Tienes ${contactUsage.used.toLocaleString("es-CO")} de ${contactUsage.limit.toLocaleString("es-CO")} contactos de tu plan.`
        : null;
    const pipelineList = allPipelines.map((p) => ({ id: p.id, name: p.name }));
    return (
      <FitHeight bleed>
        <div className="flex h-full flex-col bg-background max-md:h-[calc(100dvh-7rem)] max-md:min-h-[26rem]">
          <CrmLivePoller businessId={id} />
          {usageWarning && (
            <p className="flex-none pn-gris px-4 py-2 text-sm">
              {usageWarning}{" "}
              <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                Ampliar mi plan
              </a>
            </p>
          )}
          <div className="min-h-0 flex-1">
            <CrmWorkspace
              view={tab}
              businessId={id}
              stages={stages}
              pipelines={pipelineOptions}
              currentPipelineId={selectedPipeline.id}
              conversations={conversationSummaries}
              templates={approvedTemplates}
              stageCounts={stageCountMap}
              totalConversations={totalConversations}
              archivedView={archivedView}
              leading={
                <>
                  {allPipelines.length > 1 ? (
                    <PipelineSwitcher pipelines={pipelineList} selectedPipelineId={selectedPipeline.id} title />
                  ) : (
                    <h1 className="crm-nombre">{selectedPipeline.name}</h1>
                  )}
                  <PipelineAiToggle key={selectedPipeline.id} businessId={id} pipelineId={selectedPipeline.id} enabled={selectedPipeline.aiEnabled} />
                </>
              }
              trailing={
                <>
                  <CrmTabs activeTab={tab} />
                  <MoreMenu>
                  <PipelineSettingsButton count={allPipelines.length} menuItem>
                    <PipelineManager businessId={id} pipelines={allPipelines} />
                  </PipelineSettingsButton>
                  <ImportContactsDialog businessId={id} stages={stages} menuItem />
                  <BroadcastDialog
                    businessId={id}
                    businessName={business.name}
                    pipelines={pipelineOptions}
                    defaultPipelineId={selectedPipeline.id}
                    templates={approvedTemplates}
                    stageCounts={stageCountMap}
                    totalConversations={totalConversations}
                    triggerLabel={
                      <>
                        <Icon name="megaphone" /> Nueva difusión
                      </>
                    }
                    triggerClassName="pn-op"
                  />
                  <Link
                    href={`/dashboard/businesses/${id}/automatizaciones`}
                    className="pn-op"
                  >
                    <Icon name="bolt" /> Automatizar este embudo
                  </Link>
                  </MoreMenu>
                  <ContactFormDialog
                    mode="create"
                    businessId={id}
                    stages={stages}
                    triggerLabel="+ Nuevo contacto"
                    triggerClassName="pn-btn pn-btn-lima"
                  />
                </>
              }
            />
          </div>
        </div>
      </FitHeight>
    );
  }

  if (section === "difusiones") {
    const dialog = { businessName: business.name, pipelines: pipelineOptions, defaultPipelineId: selectedPipeline.id, templates: approvedTemplates, stageCounts: stageCountMap, totalConversations };
    const create = <BroadcastDialog businessId={id} {...dialog} triggerLabel="Nueva difusión" triggerClassName="pn-btn pn-btn-lima" />;
    return (
      <div className="pn-pagina">
        <CrmLivePoller businessId={id} />
        <div className={broadcastId ? "max-md:hidden" : undefined}>
          <PageHead title={title}>
            <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section={section} />
            {create}
          </PageHead>
        </div>
        {broadcastsView.length === 0 && !broadcastId ? (
          <EmptyState scene="envio" title="Escríbele a todos de una vez" actions={create}>
            Elige una plantilla aprobada y a quién va. Después verás quién la recibió, la leyó y respondió.
          </EmptyState>
        ) : (
          <BroadcastDesk businessId={id} broadcasts={broadcastsView} dialog={dialog} selectedId={broadcastId} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-3">
      <CrmLivePoller businessId={id} />
      {/* On a computer the pickers live in the list's own header; on a phone the title and the agent share one row. */}
      <div className={`${hideChromeOnMobile} md:hidden`}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">{title}</h1>
          <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section={section} />
        </div>
        {allPipelines.length > 1 && (
          <div className="mt-3">
            <PipelineSwitcher pipelines={allPipelines.map((p) => ({ id: p.id, name: p.name }))} selectedPipelineId={selectedPipeline.id} />
          </div>
        )}
      </div>
      <ConversationSplitView
        businessId={id}
        stages={stages}
        pipelines={pipelineOptions}
        listHeader={
          <>
            <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section="conversaciones" />
            <ChannelSwitch businessId={id} active="whatsapp" facebook={!!social?.fbPageId} instagram={!!social?.igUserId} />
            {allPipelines.length > 1 && (
              <PipelineSwitcher pipelines={allPipelines.map((p) => ({ id: p.id, name: p.name }))} selectedPipelineId={selectedPipeline.id} />
            )}
          </>
        }
        conversations={conversationSummaries}
        selectedConversationId={conv ?? null}
        selectedConversation={selectedConversation}
        templates={approvedTemplates}
      />
    </div>
  );
}
