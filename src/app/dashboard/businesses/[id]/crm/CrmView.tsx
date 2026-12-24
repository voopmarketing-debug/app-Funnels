import { IconText } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { isReplyWindowOpen } from "@/lib/messageWindow";
import { PipelineManager } from "../PipelineManager";
import { CrmWorkspace } from "./CrmWorkspace";
import { PipelineSettingsButton } from "./PipelineSettingsButton";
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
import { BroadcastHistory, type BroadcastRow } from "./BroadcastHistory";
import { AgentSwitcher } from "../AgentSwitcher";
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
}: {
  id: string;
  section: CrmSection;
  query: { tab?: string; conv?: string; pipeline?: string; archivados?: string };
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

  const TITLES: Record<CrmSection, { title: string; blurb: React.ReactNode }> = {
    conversaciones: {
      title: "Conversaciones",
      blurb: "Todos los chats de WhatsApp de tus clientes. Tu agente de IA responde solo; tú puedes tomar cualquier chat cuando quieras.",
    },
    difusiones: {
      title: "Difusiones",
      blurb: "Envía un mensaje a muchos clientes a la vez con una plantilla aprobada de WhatsApp y mira cuántos lo recibieron y lo leyeron.",
    },
    crm: {
      title: "CRM",
      blurb: (
        <>
          <span aria-hidden="true"><IconText text="🤖 " /></span>Tu agente de IA mueve a cada cliente de etapa solo, según cómo va la conversación: cuando muestra interés,
          agenda o confirma su compra. Tú puedes moverlo a mano cuando quieras; el agente nunca lo regresa.
        </>
      ),
    },
  };
  const { title, blurb } = TITLES[section];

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
            <p className="flex-none border-b border-[var(--status-warn)]/40 bg-[var(--status-warn)]/10 px-4 py-1.5 text-xs text-ink">
              {usageWarning}{" "}
              <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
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
                    <h1 className="truncate text-sm font-bold uppercase tracking-wide text-ink">{selectedPipeline.name}</h1>
                  )}
                  <PipelineAiToggle key={selectedPipeline.id} businessId={id} pipelineId={selectedPipeline.id} enabled={selectedPipeline.aiEnabled} />
                  <CrmTabs activeTab={tab} compact />
                </>
              }
              trailing={
                <>
                  <ImportContactsDialog businessId={id} stages={stages} iconOnly />
                  <PipelineSettingsButton count={allPipelines.length} iconOnly>
                    <PipelineManager businessId={id} pipelines={allPipelines} />
                  </PipelineSettingsButton>
                  <BroadcastDialog
                    businessId={id}
                    businessName={business.name}
                    pipelines={pipelineOptions}
                    defaultPipelineId={selectedPipeline.id}
                    templates={approvedTemplates}
                    stageCounts={stageCountMap}
                    totalConversations={totalConversations}
                    triggerLabel={<IconText text="✉️" />}
                    triggerTitle="Nueva difusión"
                    triggerClassName="h-8 w-8 rounded-md border border-border-strong text-sm text-ink transition hover:border-accent hover:text-accent"
                  />
                  <Link
                    href={`/dashboard/businesses/${id}/automatizaciones`}
                    title="Automatizaciones"
                    className="whitespace-nowrap rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                  >
                    <IconText text="⚡" /><span className="max-md:hidden"> Automatiza</span>
                  </Link>
                  <ContactFormDialog
                    mode="create"
                    businessId={id}
                    stages={stages}
                    triggerLabel="+ Nuevo lead"
                    triggerClassName="whitespace-nowrap rounded-md bg-accent px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-accent-ink transition hover:bg-accent-hover"
                  />
                </>
              }
            />
          </div>
        </div>
      </FitHeight>
    );
  }

  return (
    <div className={section === "conversaciones" ? "space-y-4 md:space-y-3" : "space-y-4 md:space-y-6"}>
      <CrmLivePoller businessId={id} />
      {/* Conversaciones on a computer: one slim row (title + pickers) so the chat gets the whole height, like an inbox. */}
      <div className={`${hideChromeOnMobile} ${section === "conversaciones" ? "md:hidden" : ""}`}>
        <Link href={`/dashboard/businesses/${id}`} className={`hidden text-sm text-ink-muted underline hover:text-ink ${section === "conversaciones" ? "" : "sm:inline"}`}>
          ← {business.name}
        </Link>
        {/* On a phone the title and the business picker share one row, and the long explanation
            goes away so the list of chats starts right below. */}
        <div className={`flex items-center justify-between gap-3 sm:mt-1 sm:flex-wrap sm:items-baseline sm:gap-4 ${section === "conversaciones" ? "md:mt-0 md:flex-nowrap md:items-center" : ""}`}>
          <h1 className={section === "conversaciones" ? "text-xl font-bold md:text-lg" : "text-xl font-bold"}>{title}</h1>
          <div className="flex min-w-0 items-center gap-2">
            {section === "conversaciones" && allPipelines.length > 1 && (
              <div className="hidden md:block">
                <PipelineSwitcher pipelines={allPipelines.map((p) => ({ id: p.id, name: p.name }))} selectedPipelineId={selectedPipeline.id} />
              </div>
            )}
            <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section={section} />
          </div>
        </div>
        {section !== "conversaciones" && <p className="mt-1 text-sm text-ink-muted">{blurb}</p>}
      </div>

      <div className="space-y-3">
        {section === "crm" && contactUsage.limit !== null && contactUsage.status !== "good" && (
          <p className="rounded-lg border border-[var(--status-warn)]/40 bg-[var(--status-warn)]/10 px-3 py-2 text-sm text-ink">
            {contactUsage.status === "critical"
              ? `Llegaste al máximo de ${contactUsage.limit.toLocaleString("es-CO")} contactos de tu plan: los que te escriban por WhatsApp se siguen guardando, pero ya no puedes agregar ni importar más.`
              : `Tienes ${contactUsage.used.toLocaleString("es-CO")} de ${contactUsage.limit.toLocaleString("es-CO")} contactos de tu plan.`}{" "}
            <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
              Ampliar mi plan
            </a>
          </p>
        )}
        <div className={`${hideChromeOnMobile ? "hidden md:flex" : "flex"} ${section === "conversaciones" ? "md:hidden" : ""} flex-wrap items-center justify-between gap-2`}>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {section === "crm" && <CrmTabs activeTab={tab} />}
            {section !== "difusiones" && allPipelines.length > 1 && (
              <PipelineSwitcher
                pipelines={allPipelines.map((p) => ({ id: p.id, name: p.name }))}
                selectedPipelineId={selectedPipeline.id}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {section === "crm" && (
              <>
                <ContactFormDialog mode="create" businessId={id} stages={stages} />
                <ImportContactsDialog businessId={id} stages={stages} />
                {/* Embudos/etapas live behind a button now — a big card on top
                    of the board pushed the actual pipeline below the fold. */}
                <PipelineSettingsButton count={allPipelines.length}>
                  <PipelineManager businessId={id} pipelines={allPipelines} />
                </PipelineSettingsButton>
              </>
            )}
            {section !== "conversaciones" && (
              <BroadcastDialog
                businessId={id}
                businessName={business.name}
                pipelines={pipelineOptions}
                defaultPipelineId={selectedPipeline.id}
                templates={approvedTemplates}
                stageCounts={stageCountMap}
                totalConversations={totalConversations}
              />
            )}
          </div>
        </div>

        {(tab === "board" || tab === "list") && (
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
          />
        )}
        {tab === "broadcasts" && (
          <BroadcastHistory
            businessId={id}
            broadcasts={broadcastsView}
            dialog={{
              businessName: business.name,
              pipelines: pipelineOptions,
              defaultPipelineId: selectedPipeline.id,
              templates: approvedTemplates,
              stageCounts: stageCountMap,
              totalConversations,
            }}
          />
        )}
        {tab === "chat" && (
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
        )}
      </div>
    </div>
  );
}
