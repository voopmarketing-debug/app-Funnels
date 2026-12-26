import { IconText } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getBusinessAnalytics, getActiveContactsThisMonth, isDateRangeKey, type DateRangeKey } from "@/lib/analytics";
import { RangePills } from "./analytics/RangePills";
import { DateRangePicker } from "./redes/DateRangePicker";
import { MAX_CUSTOM_DAYS, parseCustomRange } from "@/lib/dateRanges";
import { dayLabel, todayInColombia } from "@/lib/socialRanges";
import { getAccountAddonCapacity, getBusinessOwnerId } from "@/lib/addons";
import { findPack } from "@/lib/addonPacks";
import { PLAN_LIMITS, planUsageStatus } from "@/lib/plans";
import { AgentForm } from "./AgentForm";
import { AgentSwitcher } from "./AgentSwitcher";
import { WabaCredentialsForm } from "./WabaCredentialsForm";
import { isAgencyAdmin } from "@/lib/authz";
import { AgentMediaManager } from "./AgentMediaManager";
import { AgentPowerButton } from "./AgentPowerButton";
import { PlanUsageCard } from "./PlanUsageCard";
import { getAiReplyAllowance } from "@/lib/aiReplyBudget";
import { StatTile } from "./analytics/StatTile";
import { ChatIcon, ClockIcon, BoltIcon, HourglassIcon } from "./analytics/StatIcons";
import { WhatsAppHealthPanel } from "./WhatsAppHealthPanel";
import { isRecentWebhookError } from "@/lib/whatsappHealth";
import { IntegrationCard, type IntegrationStatus } from "./IntegrationCard";
import { CatalogScene, ProductScene, PromptScene, Robot, SocialScene, StockScene, TeamScene, TemplateScene, WebsiteScene, WhatsAppScene } from "./ConnectionScenes";
import { CatalogLogo, SparkLogo, WhatsAppLogo } from "./IntegrationLogos";

// Fixed brand tiles — same in light and dark, like Kommo's integration logos.

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function formatMinutes(value: number | null): string {
  if (value === null) return "—";
  if (value < 1) return "<1 min";
  return value < 10 ? `${value.toFixed(1)} min` : `${Math.round(value)} min`;
}

// Same thresholds as analytics/page.tsx's stat tiles — kept in sync so this
// compact row and the full KPI page always agree on what "bien"/"atención"/
// "crítico" mean for the same metric.
type Status = "good" | "warning" | "critical" | "neutral";

function automationStatus(rate: number | null): Status {
  if (rate === null) return "neutral";
  if (rate >= 80) return "good";
  if (rate >= 50) return "warning";
  return "critical";
}

function responseTimeStatus(minutes: number | null): Status {
  if (minutes === null) return "neutral";
  if (minutes <= 5) return "good";
  if (minutes <= 30) return "warning";
  return "critical";
}

function awaitingReplyStatus(count: number): Status {
  if (count === 0) return "good";
  if (count <= 3) return "warning";
  return "critical";
}

const RANGE_PHRASE: Record<DateRangeKey, string> = {
  today: "hoy",
  yesterday: "ayer",
  "7d": "en los últimos 7 días",
  "15d": "en los últimos 15 días",
  "30d": "en el último mes",
};

export default async function BusinessPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string; compra?: string; desde?: string; hasta?: string }>;
}) {
  const { id } = await params;
  const { range, compra, desde, hasta } = await searchParams;
  // "Rendimiento" opens on today's numbers; the pills switch the period.
  const rangeKey: DateRangeKey = range && isDateRangeKey(range) ? range : "today";
  // Days picked on the calendar win over the pills.
  const custom = parseCustomRange(desde, hasta, new Date().toISOString().slice(0, 10));
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { include: { agent: true } } },
  });

  if (!membership) notFound();
  const { business } = membership;
  // Every agent this login can open, for the switcher under the title.
  const accessibleBusinesses = await prisma.membership.findMany({
    where: { userId: session.user.id },
    select: { business: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const agencyViewer = await isAgencyAdmin(session.user.id);
  // A MEMBER is an invited teammate (e.g. a salesperson) — full CRM access,
  // but locked out of business-wide settings (see requireBusinessOwnerOrAdmin
  // in lib/authz.ts). Everything below that's owner/admin-only is skipped
  // entirely for them, not just visually hidden.
  const canManageBusiness = membership.role !== "MEMBER";

  const [analytics, activeContacts, agentMedia, approvedTemplates, websiteCount, teamMembers, productCount, stockedProducts, social, lastTemplate, lastWebsite, team, lastProduct] = await Promise.all([
    getBusinessAnalytics(id, custom ?? rangeKey),
    getActiveContactsThisMonth(id),
    canManageBusiness
      ? prisma.agentMedia.findMany({
          where: { businessId: id },
          orderBy: { createdAt: "desc" },
          select: { id: true, label: true, mediaType: true, filename: true, sizeBytes: true, url: true },
        })
      : Promise.resolve([]),
    prisma.messageTemplate.count({ where: { businessId: id, status: "APPROVED" } }),
    prisma.website.count({ where: { businessId: id } }),
    prisma.membership.count({ where: { businessId: id, role: "MEMBER" } }),
    prisma.product.count({ where: { businessId: id } }),
    prisma.product.findMany({ where: { businessId: id, trackStock: true }, select: { stock: true, lowStockAt: true }, orderBy: { stock: "desc" } }),
    prisma.socialConnection.findUnique({ where: { businessId: id }, select: { fbPageId: true, igUserId: true, adAccountId: true } }),
    // What the drawings of the connection cards show: the business's own things.
    prisma.messageTemplate.findFirst({ where: { businessId: id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, select: { bodyText: true, variableTags: true } }),
    prisma.website.findFirst({ where: { businessId: id }, orderBy: { updatedAt: "desc" }, select: { name: true } }),
    prisma.membership.findMany({ where: { businessId: id, role: "MEMBER" }, take: 3, orderBy: { createdAt: "asc" }, select: { user: { select: { name: true, email: true } } } }),
    prisma.product.findFirst({ where: { businessId: id, active: true }, orderBy: [{ position: "asc" }, { createdAt: "desc" }], select: { name: true, price: true, currency: true, imageUrl: true } }),
  ]);
  const soldOutCount = stockedProducts.filter((p) => p.stock <= 0).length;
  const lowStockCount = stockedProducts.filter((p) => p.stock > 0 && p.stock <= p.lowStockAt).length;
  const inventoryStatus: IntegrationStatus =
    stockedProducts.length === 0
      ? { tone: "todo", label: "Sin inventario" }
      : soldOutCount + lowStockCount > 0
        ? { tone: "warn", label: [soldOutCount && `${soldOutCount} agotado${soldOutCount === 1 ? "" : "s"}`, lowStockCount && `${lowStockCount} por agotarse`].filter(Boolean).join(" · ") }
        : { tone: "done", label: `${stockedProducts.length} con stock` };

  // Plan + active packs, counted per account like the agent does.
  const ownerId = await getBusinessOwnerId(id);
  const addonCapacity = ownerId ? await getAccountAddonCapacity(ownerId) : null;
  const basePlanLimit = PLAN_LIMITS[business.planTier];
  const planLimit = basePlanLimit === null ? null : basePlanLimit + (addonCapacity?.extraContacts ?? 0);
  const planStatus = planUsageStatus(activeContacts, planLimit);
  const replyAllowance = canManageBusiness ? await getAiReplyAllowance(id, business.planTier, ownerId) : null;
  // Back from Mercado Pago (?compra=<pack id>): say whether it's active yet.
  const purchase =
    compra && ownerId ? await prisma.accountAddon.findFirst({ where: { id: compra, userId: ownerId }, select: { status: true, packKey: true } }) : null;
  const canEditPlan = membership.role === "ADMIN";

  // Same "done" rules as Inicio's "Primeros pasos" checklist.
  const whatsappConnected = !!business.wabaPhoneNumberId && !!business.wabaAccessToken;
  const whatsappBroken = whatsappConnected && business.whatsappHealthOk === false;
  const promptReady = (business.agent?.systemPrompt?.trim().length ?? 0) >= 120;
  const hasConversations = analytics.totalConversations > 0;
  const period = custom ? (custom.since === custom.until ? `el ${dayLabel(custom.since)}` : `entre el ${dayLabel(custom.since, false)} y el ${dayLabel(custom.until)}`) : RANGE_PHRASE[rangeKey];
  const setupSteps = [
    { id: "whatsapp", done: whatsappConnected, title: "Conecta tu WhatsApp", body: "Los datos que te da Meta para tu número." },
    { id: "instrucciones", done: promptReady, title: "Entrena a tu agente", body: "Qué vendes, precios y cómo debe responder." },
    { id: null, done: hasConversations, title: "Haz una prueba", body: "Escríbele \"Hola\" a tu número desde otro celular." },
  ];
  const setupDone = setupSteps.every((step) => step.done);

  const whatsappStatus: IntegrationStatus = whatsappBroken
    ? { tone: "warn", label: "Revisar conexión" }
    : whatsappConnected
      ? { tone: "done", label: "Conectado" }
      : { tone: "todo", label: "Sin conectar" };

  const socialConnected = !!social && !!(social.fbPageId || social.adAccountId);
  const connections = [whatsappConnected && !whatsappBroken, promptReady, agentMedia.length > 0, productCount > 0, stockedProducts.length > 0, approvedTemplates > 0, websiteCount > 0, socialConnected, teamMembers > 0];
  const connectedCount = connections.filter(Boolean).length;

  // The health panel is reassurance when all is well (shown under the
  // connections) and an alarm when it isn't (moved to the top).
  const healthProblem =
    whatsappBroken || (business.webhookErrorAt !== null && isRecentWebhookError(business.webhookErrorAt));
  const healthPanel =
    canManageBusiness && business.wabaPhoneNumberId ? (
      <WhatsAppHealthPanel
          businessId={id}
          lastWebhookAt={business.lastWebhookAt}
          webhookError={isRecentWebhookError(business.webhookErrorAt) ? business.webhookError : null}
          webhookErrorAt={isRecentWebhookError(business.webhookErrorAt) ? business.webhookErrorAt : null}
          healthOk={business.whatsappHealthOk}
          healthMessage={business.whatsappHealthMessage}
          healthCheckedAt={business.whatsappHealthCheckedAt}
        />
    ) : null;

  const shortcutClass =
    "fl-raised flex-none whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold text-ink-muted hover:text-ink";

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent [&_svg]:h-8 [&_svg]:w-8">
            <Robot />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{business.name}</h1>
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span
                className={`h-1.5 w-1.5 flex-none rounded-full ${
                  whatsappBroken ? "bg-error" : whatsappConnected ? "bg-accent" : "bg-ink-faint"
                }`}
              />
              {whatsappBroken ? "WhatsApp con problemas" : whatsappConnected ? "WhatsApp conectado" : "WhatsApp sin conectar"}
            </p>
          </div>
        </div>
        {/* On phones the shortcuts scroll sideways in one row instead of
            pushing the page wider than the screen. */}
        <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:overflow-visible md:pb-0">
          {canManageBusiness && (
            <div className="order-first flex-none whitespace-nowrap md:order-last">
              <AgentPowerButton businessId={id} enabled={business.agent?.enabled ?? true} />
            </div>
          )}
          <Link href={`/dashboard/businesses/${id}/conversaciones`} className={shortcutClass}>
            Conversaciones
          </Link>
          <Link href={`/dashboard/businesses/${id}/analytics`} className={shortcutClass}>
            KPIs
          </Link>
          <Link href={`/dashboard/businesses/${id}/redes`} className={shortcutClass}>
            Redes
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section="" />
        <Link href="/dashboard/agentes" className="text-sm text-ink-muted underline hover:text-ink">
          Ver todos los agentes
        </Link>
      </div>

      {purchase && (
        <div
          className={`rounded-xl border p-4 text-sm ${
            purchase.status === "ACTIVE" ? "border-accent/50 bg-accent/10 text-ink" : "border-border bg-surface text-ink-muted"
          }`}
        >
          <IconText
            text={
              purchase.status === "ACTIVE"
                ? `✅ ¡Listo! Tu paquete ${findPack(purchase.packKey)?.title ?? ""} ya está activo y sumado a tu plan.`
                : "⏳ Estamos confirmando tu pago con Mercado Pago. En cuanto se apruebe, el paquete se activa solo y te avisamos en la campana (recarga en un minuto)."
            }
          />
        </div>
      )}

      {canManageBusiness && !setupDone && (
        <section className="fl-card-hero p-4 md:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">Pon a funcionar tu agente</h2>
            <p className="text-xs text-ink-muted">
              {setupSteps.filter((step) => step.done).length} de {setupSteps.length} pasos listos
            </p>
          </div>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {setupSteps.map((step, index) => {
              const isNext = !step.done && setupSteps.slice(0, index).every((prev) => prev.done);
              return (
                <li
                  key={step.title}
                  className={`flex items-start gap-3 rounded-xl border p-3 ${
                    isNext ? "border-accent/50 bg-accent/5" : "border-border bg-surface/60"
                  }`}
                >
                  <span
                    className={`fl-mono flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${
                      step.done ? "bg-accent text-accent-ink" : isNext ? "border-2 border-accent text-accent" : "border border-border text-ink-faint"
                    }`}
                  >
                    {step.done ? "✓" : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${step.done ? "text-ink-muted line-through decoration-ink-faint" : "text-ink"}`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-ink-muted">{step.body}</p>
                    {isNext && step.id && (
                      <a
                        href={`#${step.id}`}
                        className="mt-2 inline-block rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
                      >
                        Empezar
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {healthProblem && healthPanel}

      {canManageBusiness ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Conexiones del agente</h2>
              <p className="text-sm text-ink-muted">
                {connectedCount === connections.length
                  ? "Tu agente tiene todo lo que necesita para vender."
                  : "Todo lo que tu agente necesita para vender. Las de borde punteado te faltan."}
              </p>
            </div>
            <p className="cx-avance">
              <span>
                {connectedCount} de {connections.length} conectadas
              </span>
              <span aria-hidden="true">
                <span style={{ width: `${(connectedCount / connections.length) * 100}%` }} />
              </span>
            </p>
          </div>
          <div className="cx">
            <div className="cx-grid">
              <IntegrationCard
                id="whatsapp"
                title="WhatsApp Business"
                description="Tu agente recibe y responde aquí."
                logo={<WhatsAppLogo />}
                scene={<WhatsAppScene on={whatsappConnected && !whatsappBroken} />}
                tone="lima"
                wide
                status={whatsappStatus}
                actionLabel={whatsappConnected ? "Configurar" : "Conectar"}
                required
                dialogTitle="Conectar WhatsApp Business"
              >
                <WabaCredentialsForm
                  businessId={id}
                  wabaPhoneNumberId={business.wabaPhoneNumberId ?? ""}
                  wabaId={business.wabaId ?? ""}
                  isAgency={agencyViewer}
                  signup={
                    process.env.META_APP_ID && process.env.META_WA_CONFIG_ID
                      ? { appId: process.env.META_APP_ID, configId: process.env.META_WA_CONFIG_ID }
                      : null
                  }
                />
              </IntegrationCard>
              <IntegrationCard
                id="instrucciones"
                title="Instrucciones del agente"
                description="Qué vendes y cómo hablar."
                logo={<SparkLogo />}
                scene={<PromptScene ready={promptReady} />}
                tone="gris"
                status={promptReady ? { tone: "done", label: "Entrenado" } : { tone: "todo", label: "Sin entrenar" }}
                actionLabel={promptReady ? "Editar" : "Entrenar"}
                required
                dialogTitle="Instrucciones del agente de IA"
              >
                <AgentForm
                  // Remounts when the prompt changes elsewhere (e.g. applied from
                  // the Asistente Funnels), so the editor never shows a stale copy.
                  key={business.agent?.updatedAt.toISOString() ?? "none"}
                  businessId={id}
                  systemPrompt={business.agent?.systemPrompt ?? ""}
                  tone={business.agent?.tone ?? "cercano"}
                  replyLength={business.agent?.replyLength ?? "breve"}
                  industry={business.industry}
                />
              </IntegrationCard>
              <IntegrationCard
                id="catalogo"
                title="Fotos y catálogo"
                description="La IA los envía cuando los piden."
                logo={<CatalogLogo />}
                scene={<CatalogScene photos={agentMedia.filter((m) => m.mediaType === "image").slice(0, 3).map((m) => m.url)} count={agentMedia.length} />}
                tone="negro"
                status={
                  agentMedia.length > 0
                    ? { tone: "done", label: `${agentMedia.length} ${agentMedia.length === 1 ? "archivo" : "archivos"}` }
                    : { tone: "todo", label: "Sin archivos" }
                }
                actionLabel={agentMedia.length > 0 ? "Administrar" : "Agregar"}
                dialogTitle="Fotos y catálogo"
                dialogWide
              >
                <AgentMediaManager businessId={id} media={agentMedia} />
              </IntegrationCard>
              <IntegrationCard
                id="productos"
                title="Productos"
                description="Tu catálogo con precios."
                scene={<ProductScene product={lastProduct} />}
                tone="blanco"
                status={
                  productCount > 0
                    ? { tone: "done", label: `${productCount} ${productCount === 1 ? "producto" : "productos"}` }
                    : { tone: "todo", label: "Sin productos" }
                }
                actionLabel={productCount > 0 ? "Administrar" : "Agregar"}
                href={`/dashboard/businesses/${id}/productos`}
              />
              <IntegrationCard
                id="inventario"
                title="Inventario"
                description="Te avisa cuando algo se acaba."
                scene={<StockScene products={stockedProducts} />}
                tone="negro"
                status={inventoryStatus}
                actionLabel={stockedProducts.length > 0 ? "Ver inventario" : "Activar"}
                href={`/dashboard/businesses/${id}/inventario`}
              />
              <IntegrationCard
                id="plantillas"
                title="Plantillas de WhatsApp"
                description={"Para escribir después de 24\u00a0h."}
                scene={<TemplateScene body={lastTemplate?.bodyText ?? null} tags={Array.isArray(lastTemplate?.variableTags) ? lastTemplate.variableTags.map(String) : []} />}
                tone="negro"
                status={
                  approvedTemplates > 0
                    ? { tone: "done", label: `${approvedTemplates} ${approvedTemplates === 1 ? "aprobada" : "aprobadas"}` }
                    : { tone: "todo", label: business.wabaId ? "Ninguna aprobada" : "Requiere WABA ID" }
                }
                actionLabel={approvedTemplates > 0 ? "Ver plantillas" : "Crear"}
                href={`/dashboard/businesses/${id}/templates`}
              />
              <IntegrationCard
                id="sitio-web"
                title="Sitio web y agenda"
                description="Páginas y citas en línea."
                scene={<WebsiteScene name={lastWebsite?.name ?? null} />}
                tone="gris"
                status={
                  websiteCount > 0
                    ? { tone: "done", label: `${websiteCount} ${websiteCount === 1 ? "página" : "páginas"}` }
                    : { tone: "todo", label: "Sin páginas" }
                }
                actionLabel={websiteCount > 0 ? "Ver páginas" : "Crear"}
                href={`/dashboard/businesses/${id}/website`}
              />
              <IntegrationCard
                id="redes"
                title="Redes sociales"
                description="Seguidores, publicaciones y anuncios en un solo lugar."
                scene={<SocialScene on={socialConnected} />}
                tone="negro"
                wide
                status={
                  socialConnected && social
                    ? { tone: "done", label: [social.fbPageId && "Facebook", social.igUserId && "Instagram", social.adAccountId && "Ads"].filter(Boolean).join(" · ") }
                    : { tone: "todo", label: "Sin conectar" }
                }
                actionLabel={social ? "Ver métricas" : "Conectar"}
                href={`/dashboard/businesses/${id}/redes`}
              />
              <IntegrationCard
                id="equipo"
                title="Equipo de ventas"
                description="Invita a quienes atienden contigo."
                scene={<TeamScene owner={session.user.name ?? session.user.email ?? ""} members={team.map((m) => m.user.name ?? m.user.email)} />}
                tone="blanco"
                wide
                status={
                  teamMembers > 0
                    ? { tone: "done", label: `${teamMembers} ${teamMembers === 1 ? "vendedor" : "vendedores"}` }
                    : { tone: "todo", label: "Solo tú" }
                }
                actionLabel={teamMembers > 0 ? "Administrar" : "Invitar"}
                href="/dashboard/account"
              />
            </div>
          </div>
        </section>
      ) : (
        <div className="fl-card p-6 text-center">
          <p className="text-sm text-ink">
            Tu acceso a este negocio es de equipo de ventas: puedes trabajar el CRM y tus conversaciones, pero no
            la configuración del negocio.
          </p>
          <Link
            href={`/dashboard/businesses/${id}/crm`}
            className="mt-3 inline-block rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            Ir al CRM
          </Link>
        </div>
      )}

      {!healthProblem && healthPanel}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Rendimiento</h2>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <RangePills value={custom ? null : rangeKey} />
            <DateRangePicker value={custom} today={todayInColombia()} align="right" emptyLabel="Fechas" showClear={false} maxDays={MAX_CUSTOM_DAYS} resetParams={["range"]} hint="Elige el primer y el último día (hasta 3 meses)." />
          </div>
        </div>
        {canManageBusiness && (
          <PlanUsageCard
            businessId={id}
            planTier={business.planTier}
            used={activeContacts}
            limit={planLimit}
            status={planStatus}
            repliesUsed={replyAllowance?.used ?? 0}
            repliesLimit={replyAllowance?.limit ?? null}
            canEditPlan={canEditPlan}
          />
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label="Clientes nuevos"
            hint="Te escribieron por primera vez"
            value={String(analytics.newConversations)}
            sublabel={`${analytics.totalConversations.toLocaleString("es-CO")} en total`}
            description={`Personas que te escribieron por primera vez ${period}.`}
            tone="accent"
            icon={<ChatIcon />}
          />
          <StatTile
            label="Tiempo de respuesta"
            hint="Promedio hasta que el cliente recibe respuesta"
            value={formatMinutes(analytics.responseTime.avgMinutes)}
            status={responseTimeStatus(analytics.responseTime.avgMinutes)}
            description={`En promedio ${period}, cuánto tardó en llegar una respuesta después de que un cliente escribió. Entre menos, mejor.`}
            tone="amber"
            icon={<ClockIcon />}
          />
          <StatTile
            label="Atendido por la IA"
            hint="Respuestas sin que nadie interviniera"
            value={formatPercent(analytics.automationRate)}
            status={automationStatus(analytics.automationRate)}
            description={`De cada 100 respuestas enviadas ${period}, cuántas las contestó la IA sola, sin que nadie de tu equipo interviniera.`}
            tone="secondary"
            icon={<BoltIcon />}
          />
          <StatTile
            label="Esperando respuesta"
            hint="Clientes sin contestar"
            value={String(analytics.awaitingReply)}
            sublabel="ahora mismo"
            status={awaitingReplyStatus(analytics.awaitingReply)}
            description="Conversaciones donde el cliente escribió último y todavía nadie —ni la IA ni una persona— le ha contestado."
            tone="blue"
            icon={<HourglassIcon />}
          />
        </div>
      </section>
    </div>
  );
}
