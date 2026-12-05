import { prisma } from "@/lib/prisma";
import { bodyWithTags, readStoredTags } from "@/lib/templateTags";
import type { EditorData } from "./[automationId]/StepForm";

/** What the flow editor needs to know about the business: its stages, embudos, approved templates and other flows. */
export async function loadEditorData(businessId: string, exceptAutomationId?: string): Promise<{ editorData: EditorData; whatsappConnected: boolean }> {
  const [stages, pipelines, templates, others, business] = await Promise.all([
    prisma.pipelineStage.findMany({ where: { businessId }, orderBy: [{ pipeline: { position: "asc" } }, { position: "asc" }], select: { id: true, name: true, pipelineId: true, pipeline: { select: { name: true } } } }),
    prisma.pipeline.findMany({ where: { businessId }, orderBy: { position: "asc" }, select: { id: true, name: true } }),
    prisma.messageTemplate.findMany({ where: { businessId, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, bodyText: true, headerImageUrl: true, buttons: true, variableTags: true } }),
    prisma.automation.findMany({ where: { businessId, ...(exceptAutomationId ? { NOT: { id: exceptAutomationId } } : {}) }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    prisma.business.findUnique({ where: { id: businessId }, select: { wabaAccessToken: true, wabaPhoneNumberId: true } }),
  ]);
  return {
    editorData: {
      stages: stages.map((s) => ({ id: s.id, name: s.name, pipelineName: s.pipeline.name, pipelineId: s.pipelineId })),
      pipelines,
      // Each template as the editor shows it: the body with its tags written out ([nombre del lead]), and its link buttons.
      templates: templates.map((t) => ({
        id: t.id,
        name: t.name,
        body: bodyWithTags(t.bodyText, readStoredTags(t.variableTags)),
        imageUrl: t.headerImageUrl,
        links: (Array.isArray(t.buttons) ? (t.buttons as { text?: unknown }[]) : []).map((b) => (typeof b?.text === "string" ? b.text : "")).filter(Boolean),
      })),
      templatesHref: `/dashboard/businesses/${businessId}/templates`,
      automations: others,
    },
    whatsappConnected: !!business?.wabaAccessToken && !!business.wabaPhoneNumberId,
  };
}
