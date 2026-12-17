import { getFlowsSummary } from "@/lib/automations/results";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkTriggers } from "@/lib/automations/flow";
import { triggerSummary } from "@/lib/automations/flowEdit";
import { canEditFlows } from "@/lib/flowAccess";
import { AutomationList, type AutomationRow } from "./AutomationList";
import { RecipeGallery } from "./RecipeGallery";
import { CommentRulesList, type CommentRuleRow } from "./CommentRulesList";
import { cleanPostTargets } from "@/lib/commentPosts";
import { shortDateTime } from "../redes/format";
import { FlowStarters } from "./FlowStarters";
import { TemplateGallery } from "./TemplateGallery";
import { bodyWithTags, readStoredTags } from "@/lib/templateTags";

export const metadata = { title: "Automatizaciones" };

export default async function AutomationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ receta?: string; etapa?: string }> }) {
  const { id } = await params;
  const { receta, etapa } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { name: true, wabaAccessToken: true, wabaPhoneNumberId: true } } },
  });
  if (!membership) notFound();

  const [automations, active, stages, templates, commentRules] = await Promise.all([
    prisma.automation.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" } }),
    prisma.automationRun.groupBy({ by: ["automationId"], where: { businessId: id, status: { in: ["RUNNING", "WAITING_REPLY", "WAITING_TIME"] } }, _count: { _all: true } }),
    prisma.pipelineStage.findMany({ where: { businessId: id }, orderBy: [{ pipeline: { position: "asc" } }, { position: "asc" }], select: { id: true, name: true, pipeline: { select: { name: true } } } }),
    prisma.messageTemplate.findMany({ where: { businessId: id, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, category: true, bodyText: true, variableTags: true } }),
    prisma.commentAutoReply.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" } }),
  ]);
  const activeBy = new Map(active.map((a) => [a.automationId, a._count._all]));
  const summary = await getFlowsSummary(id);
  const stageName = (stageId: string) => stages.find((s) => s.id === stageId)?.name ?? null;

  const rows: AutomationRow[] = automations.map((a) => {
    const triggers = checkTriggers(a.triggers);
    return {
      id: a.id,
      name: a.name,
      enabled: a.enabled,
      triggers: triggers.ok ? triggers.triggers.map((t) => triggerSummary(t, stageName)) : [],
      launches: a.launches,
      completed: a.completed,
      active: activeBy.get(a.id) ?? 0,
      contacts: summary.get(a.id)?.contacts ?? 0,
      replied: summary.get(a.id)?.replied ?? 0,
      sent: summary.get(a.id)?.sent ?? 0,
      read: summary.get(a.id)?.read ?? 0,
      clicks: summary.get(a.id)?.clicks ?? 0,
      recipe: a.recipe,
    };
  });

  const commentRows: CommentRuleRow[] = commentRules.map((r) => {
    const targets = cleanPostTargets(r.postTargets);
    return {
      id: r.id,
      name: r.name,
      keywords: r.keywords,
      networks: r.networks,
      enabled: r.enabled,
      posts: targets.length === 0 ? "Todas las publicaciones" : targets.length === 1 ? (targets[0].text?.slice(0, 60) || "1 publicación") : `${targets.length} publicaciones`,
      replyCount: r.replyCount,
      lastTriggeredLabel: r.lastTriggeredAt ? shortDateTime(r.lastTriggeredAt.toISOString()) : null,
    };
  });
  const canEditHere = canEditFlows(membership.role, membership.canManageFlows);

  return (
    <div className="min-w-0 space-y-6">
      <header className="space-y-3">
        <Link href={`/dashboard/businesses/${id}`} className="text-sm text-ink-muted underline hover:text-ink">
          ← {membership.business.name}
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Automatizaciones</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">Conversaciones de WhatsApp que se arman solas (mensajes, botones, preguntas, etiquetas y cambios de etapa) y respuestas automáticas a comentarios de Facebook e Instagram.</p>
        </div>
      </header>
      <FlowStarters businessId={id} canEdit={canEditFlows(membership.role, membership.canManageFlows)} />
      <TemplateGallery businessId={id} canEdit={canEditFlows(membership.role, membership.canManageFlows)} canRecipes={canEditFlows(membership.role, membership.canManageFlows) && !!membership.business.wabaAccessToken && !!membership.business.wabaPhoneNumberId} />
      <RecipeGallery
        businessId={id}
        stages={stages.map((s) => ({ id: s.id, name: s.name, pipelineName: s.pipeline.name }))}
        templates={templates.map((t) => ({ id: t.id, name: t.name, category: t.category, body: bodyWithTags(t.bodyText, readStoredTags(t.variableTags)) }))}
        templatesHref={`/dashboard/businesses/${id}/templates`}
        initialKey={receta}
        initialStageId={etapa}
      />
      <AutomationList hasCommentRules={commentRules.length > 0} businessId={id} rows={rows} canEdit={canEditFlows(membership.role, membership.canManageFlows)} whatsappConnected={!!membership.business.wabaAccessToken && !!membership.business.wabaPhoneNumberId} />
      <CommentRulesList businessId={id} rows={commentRows} canEdit={canEditHere} />
    </div>
  );
}
