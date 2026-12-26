import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { sendWhatsAppTemplateMessage } from "@/lib/whatsapp";
import { agendaUrlForBusiness, templateBodyParams } from "@/lib/templateSending";
import { getBroadcastUsage, remaining } from "@/lib/crmLimits";

// Who a broadcast goes to and with what, saved on the Broadcast row so a scheduled one can be sent later.
export type BroadcastParams = {
  templateId: string;
  stageId: string | null;
  pipelineId: string | null;
  conversationIds: string[] | null;
};

export type BroadcastOutcome = { totalRecipients: number; sentCount: number; failedCount: number; error?: string };

export function readBroadcastParams(value: unknown): BroadcastParams | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.templateId !== "string") return null;
  return {
    templateId: v.templateId,
    stageId: typeof v.stageId === "string" ? v.stageId : null,
    pipelineId: typeof v.pipelineId === "string" ? v.pipelineId : null,
    conversationIds: Array.isArray(v.conversationIds) ? v.conversationIds.filter((x): x is string => typeof x === "string") : null,
  };
}

/** Why a failed broadcast did not go out (saved next to its params). */
export function readBroadcastError(value: unknown): string | null {
  const error = value && typeof value === "object" ? (value as Record<string, unknown>).error : null;
  return typeof error === "string" && error ? error : null;
}

/** The contacts a set of params points to, right now. */
export function recipientsWhere(businessId: string, params: BroadcastParams) {
  return {
    businessId,
    // Contacts with paused messages (or archived ones) never get a broadcast.
    messagesPausedAt: null,
    ...(params.conversationIds ? { id: { in: params.conversationIds } } : params.stageId ? { stageId: params.stageId } : params.pipelineId ? { stage: { pipelineId: params.pipelineId } } : {}),
  };
}

function revalidateBroadcastPages(businessId: string) {
  for (const page of ["crm", "conversaciones", "difusiones"]) revalidatePath(`/dashboard/businesses/${businessId}/${page}`);
}

async function fail(broadcastId: string, businessId: string, error: string, params: BroadcastParams | null, total: number): Promise<BroadcastOutcome> {
  await prisma.broadcast.update({
    where: { id: broadcastId },
    data: { status: "FAILED", failedCount: total, completedAt: new Date(), scheduleParams: { ...(params ?? {}), error } },
  });
  revalidateBroadcastPages(businessId);
  return { totalRecipients: total, sentCount: 0, failedCount: total, error };
}

/**
 * Sends a broadcast that is already marked SENDING (the caller claimed it): finds its contacts as they are now,
 * sends the approved template to each in small concurrent batches and records every result.
 * Used right away by "Enviar ahora" and later by the scheduled job for programmed ones.
 */
export async function runBroadcast(broadcastId: string): Promise<BroadcastOutcome> {
  const broadcast = await prisma.broadcast.findUniqueOrThrow({ where: { id: broadcastId } });
  const businessId = broadcast.businessId;
  const params = readBroadcastParams(broadcast.scheduleParams);
  if (!params) return fail(broadcastId, businessId, "Faltan los datos de la difusión.", null, broadcast.totalRecipients);

  try {
    const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    if (!business.wabaAccessToken || !business.wabaPhoneNumberId) return fail(broadcastId, businessId, "El negocio no tiene WhatsApp conectado.", params, broadcast.totalRecipients);
    const template = await prisma.messageTemplate.findFirst({ where: { id: params.templateId, businessId, status: "APPROVED" } });
    if (!template) return fail(broadcastId, businessId, "La plantilla ya no está aprobada o fue eliminada.", params, broadcast.totalRecipients);

    const conversations = await prisma.conversation.findMany({
      where: recipientsWhere(businessId, params),
      select: { id: true, customerPhone: true, customerName: true, appointmentAt: true },
    });
    if (conversations.length === 0) return fail(broadcastId, businessId, "No había contactos a quienes enviar.", params, 0);

    // A programmed broadcast is checked again when it goes out: the month's allowance may have changed since.
    if (broadcast.scheduledAt) {
      const left = remaining(await getBroadcastUsage(businessId));
      if (conversations.length > left) return fail(broadcastId, businessId, `No alcanzaban los envíos masivos del mes (${left} disponibles para ${conversations.length} contactos).`, params, conversations.length);
    }

    const accessToken = decryptSecret(business.wabaAccessToken);
    const phoneNumberId = business.wabaPhoneNumberId;
    const agendaUrl = await agendaUrlForBusiness(businessId);
    const tpl = { name: template.name, language: template.language, headerImageUrl: template.headerImageUrl ?? undefined, bodyText: template.bodyText, variableTags: template.variableTags };

    const resultLog: { conversationId: string; ok: boolean; error?: string }[] = [];
    let sentCount = 0;
    const BATCH_SIZE = 5;
    for (let i = 0; i < conversations.length; i += BATCH_SIZE) {
      const batch = conversations.slice(i, i + BATCH_SIZE);
      const outcomes = await Promise.allSettled(
        batch.map(async (conv) => {
          // The template's tags take this person's own data; someone missing a piece (a date they never booked)
          // is reported, not sent a half message.
          const filled = templateBodyParams(tpl, { name: conv.customerName, appointmentAt: conv.appointmentAt, agendaUrl, businessName: business.name });
          if (!filled.ok) throw new Error(filled.error);
          const { messageId } = await sendWhatsAppTemplateMessage({
            phoneNumberId,
            accessToken,
            to: conv.customerPhone,
            templateName: template.name,
            language: template.language,
            headerImageUrl: template.headerImageUrl ?? undefined,
            bodyParams: filled.params,
          });
          await prisma.message.create({
            data: { conversationId: conv.id, role: "AGENT", content: filled.filledBody, whatsappMsgId: messageId, sentByHuman: true, broadcastId },
          });
        }),
      );
      outcomes.forEach((outcome, idx) => {
        const conversationId = batch[idx].id;
        if (outcome.status === "fulfilled") {
          sentCount++;
          resultLog.push({ conversationId, ok: true });
        } else {
          resultLog.push({ conversationId, ok: false, error: String(outcome.reason).slice(0, 300) });
        }
      });
    }

    const failedCount = conversations.length - sentCount;
    await prisma.broadcast.update({
      where: { id: broadcastId },
      data: { status: "SENT", totalRecipients: conversations.length, sentCount, failedCount, resultLog, completedAt: new Date() },
    });
    revalidateBroadcastPages(businessId);
    return { totalRecipients: conversations.length, sentCount, failedCount };
  } catch (err) {
    return fail(broadcastId, businessId, err instanceof Error ? err.message.slice(0, 300) : "Error al enviar la difusión.", params, broadcast.totalRecipients);
  }
}

/** The scheduled job: sends every programmed broadcast whose time has come (a few per run, each claimed once). */
export async function runDueBroadcasts(limit = 3): Promise<{ due: number; ran: number }> {
  const due = await prisma.broadcast.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
    orderBy: { scheduledAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let ran = 0;
  for (const { id } of due) {
    // Only one caller can flip SCHEDULED -> SENDING, so two overlapping runs never send the same one twice.
    const claimed = await prisma.broadcast.updateMany({ where: { id, status: "SCHEDULED" }, data: { status: "SENDING" } });
    if (claimed.count !== 1) continue;
    await runBroadcast(id);
    ran++;
  }
  return { due: due.length, ran };
}
