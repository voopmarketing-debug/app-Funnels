import { getFlowsSummary } from "@/lib/automations/results";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkTriggers } from "@/lib/automations/flow";
import { triggerSummary } from "@/lib/automations/flowEdit";
import { canEditFlows } from "@/lib/flowAccess";
import "./automatizaciones.css";
import { PageHead } from "@/app/dashboard/PageHead";
import { AutomationList, type AutomationRow } from "./AutomationList";
import { RecipeGallery } from "./RecipeGallery";
import { CommentRulesList, type CommentRuleRow } from "./CommentRulesList";
import { cleanPostTargets } from "@/lib/commentPosts";
import { shortDateTime } from "../redes/format";
import { FitHeight } from "../crm/FitHeight";
import { FlowStarters } from "./FlowStarters";
import { FeaturedTemplates, TemplateGallery } from "./TemplateGallery";
import { bodyWithTags, readStoredTags } from "@/lib/templateTags";

export const metadata = { title: "Automatizaciones" };

export default async function AutomationsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ receta?: string; etapa?: string; ver?: string }> }) {
  const { id } = await params;
  const { receta, etapa, ver } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { wabaAccessToken: true, wabaPhoneNumberId: true } } },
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
  const whatsappConnected = !!membership.business.wabaAccessToken && !!membership.business.wabaPhoneNumberId;
  const here = `/dashboard/businesses/${id}/automatizaciones`;
  const comments = ver === "comentarios";

  const canRecipes = canEditHere && whatsappConnected;
  // The window that sets up an automation by stage; the templates open it.
  const recipes = (
    <RecipeGallery
      businessId={id}
      stages={stages.map((s) => ({ id: s.id, name: s.name, pipelineName: s.pipeline.name }))}
      templates={templates.map((t) => ({ id: t.id, name: t.name, category: t.category, body: bodyWithTags(t.bodyText, readStoredTags(t.variableTags)) }))}
      templatesHref={`/dashboard/businesses/${id}/templates`}
      initialKey={receta}
      initialStageId={etapa}
    />
  );

  if (ver === "plantillas")
    return (
      <div className="pn-pagina">
        <PageHead title="Plantillas listas" back={{ href: here, label: "Automatizaciones" }} />
        <TemplateGallery businessId={id} canEdit={canEditHere} canRecipes={canRecipes} />
        {recipes}
      </div>
    );

  return (
    <div className="pn-pagina">
      <PageHead title="Automatizaciones">
        <nav className="fl-seg" aria-label="Qué ver">
          <Link href={here} className="fl-seg-item" aria-current={comments ? undefined : "page"}>
            Mis flujos
          </Link>
          <Link href={`${here}?ver=comentarios`} className="fl-seg-item" aria-current={comments ? "page" : undefined}>
            Comentarios
          </Link>
        </nav>
      </PageHead>
      {comments ? (
        <CommentRulesList businessId={id} rows={commentRows} canEdit={canEditHere} />
      ) : (
        <>
          {/* Two columns that fill the window (automatizaciones.css); below that width, one after the other. */}
          <FitHeight from={1080} bottom={26} className="min-w-0">
            <div className="au-mesa">
              <FlowStarters businessId={id} canEdit={canEditHere} />
              <AutomationList businessId={id} rows={rows} canEdit={canEditHere} whatsappConnected={whatsappConnected} />
              <FeaturedTemplates businessId={id} canEdit={canEditHere} canRecipes={canRecipes} />
            </div>
          </FitHeight>
          {recipes}
        </>
      )}
    </div>
  );
}
