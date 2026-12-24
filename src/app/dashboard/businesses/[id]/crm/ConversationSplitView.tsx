import "../chats.css";
import type { ReactNode } from "react";
import { FitHeight } from "./FitHeight";
import { ConversationThread } from "../ConversationThread";
import { LeadDetailPanel } from "../LeadDetailPanel";
import { Robot } from "../ConnectionScenes";
import { ConversationList } from "./ConversationList";
import type { CrmStage, CrmConversation } from "../CrmBoard";
import type { PipelineOption } from "@/lib/crmPipelines";

// WhatsApp-Web-style split inbox: every conversation on the left, the
// selected one's full thread on the right. Selection is a URL param
// (?conv=id) rather than client state, so the right pane can be
// server-rendered with real message data instead of fetching client-side.
export function ConversationSplitView({
  businessId,
  stages,
  pipelines,
  conversations,
  selectedConversationId,
  selectedConversation,
  templates,
  listHeader,
}: {
  businessId: string;
  stages: CrmStage[];
  pipelines: PipelineOption[];
  conversations: CrmConversation[];
  selectedConversationId: string | null;
  templates: { id: string; name: string; bodyText: string }[];
  // Business / funnel pickers, shown at the top of the chat list on a computer (the page has no header of its own there).
  listHeader?: ReactNode;
  selectedConversation: {
    customerName: string | null;
    customerEmail: string | null;
    customerPhone: string;
    aiPaused: boolean;
    needsHuman: boolean;
    stageId: string;
    windowOpen: boolean;
    tags: string[];
    notes: string | null;
    appointmentAt: Date | null;
    appointmentNote: string | null;
    messages: {
      id: string;
      role: "AGENT" | "CUSTOMER";
      content: string;
      sentByHuman: boolean;
      createdAt: Date;
      mediaUrl: string | null;
      mediaType: string | null;
      mediaFilename: string | null;
      deliveryStatus: string | null;
      deliveryError: string | null;
      whatsappMsgId: string | null;
      replyToWhatsappId: string | null;
    }[];
  } | null;
}) {
  // On mobile there's only room for one of {list, thread} at a time — which
  // one shows is driven by whether a conversation is selected (the same
  // `conv` URL param that already decides selectedConversation), so no
  // extra client state is needed. md: always shows both side by side,
  // exactly like before this change.
  const showListOnMobile = !selectedConversationId;

  return (
    // Mobile: an open chat fills the screen under the top bar (the CRM page
    // hides its own header while a chat is open — see crm/page.tsx), and
    // dvh keeps the composer above the phone browser's own toolbar instead
    // of behind it. On a computer FitHeight sizes the card to the screen.
    <FitHeight bleed>
      <div
        className={`ch-marco ${
          showListOnMobile
            ? "max-md:h-[calc(100dvh-12rem)] max-md:min-h-[22rem] max-md:overflow-hidden max-md:rounded-[22px]"
            : // An open chat takes the whole phone screen (above the top bar), like a messaging app.
              "max-md:fixed max-md:inset-0 max-md:z-50 max-md:h-[100dvh] max-md:!bg-[#e4e7e0] max-md:pt-[env(safe-area-inset-top,0px)]"
        }`}
      >
        <div className={`ch-panel ch-lista ${showListOnMobile ? "" : "max-md:!hidden"}`}>
          <ConversationList header={listHeader} stages={stages} conversations={conversations} selectedConversationId={selectedConversationId} />
        </div>

        <div className={`ch-panel ch-chat ch-claro ${showListOnMobile ? "max-md:!hidden" : ""}`}>
          {selectedConversation && selectedConversationId ? (
            <ConversationThread
              businessId={businessId}
              conversationId={selectedConversationId}
              customerName={selectedConversation.customerName}
              customerPhone={selectedConversation.customerPhone}
              aiPaused={selectedConversation.aiPaused}
              needsHuman={selectedConversation.needsHuman}
              messages={selectedConversation.messages}
              templates={templates}
              windowOpen={selectedConversation.windowOpen}
              mobileBackHref={`/dashboard/businesses/${businessId}/conversaciones`}
            />
          ) : (
            <div className="ch-vacio">
              <Robot />
              <p className="text-xl font-semibold tracking-tight">{conversations.length === 0 ? "Aún no hay conversaciones" : "Elige un chat"}</p>
              <p className="max-w-xs text-sm text-ink-muted">
                {conversations.length === 0
                  ? "Cuando un cliente te escriba por WhatsApp, aparecerá aquí."
                  : "Aquí verás los mensajes y, al lado, la ficha del cliente."}
              </p>
            </div>
          )}
        </div>

        {selectedConversation && selectedConversationId && (
          <LeadDetailPanel
            // Keyed by conversation: the panel's fields are local state
            // seeded from props, so without a remount switching chats kept
            // showing the previous contact's name/notes/tags.
            key={selectedConversationId}
            businessId={businessId}
            conversationId={selectedConversationId}
            customerPhone={selectedConversation.customerPhone}
            customerName={selectedConversation.customerName}
            customerEmail={selectedConversation.customerEmail}
            tags={selectedConversation.tags}
            notes={selectedConversation.notes}
            appointmentAt={selectedConversation.appointmentAt}
            appointmentNote={selectedConversation.appointmentNote}
            stageId={selectedConversation.stageId}
            pipelines={pipelines}
            messageCount={selectedConversation.messages.filter((m) => !m.content.startsWith("[ERROR INTERNO")).length}
          />
        )}
      </div>
    </FitHeight>
  );
}
