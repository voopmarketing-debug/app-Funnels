import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getBusinessAnalytics, isDateRangeKey, type DateRangeKey } from "@/lib/analytics";
import { getSalesSummary } from "@/lib/salesMetrics";
import { SalesSection } from "./SalesSection";
import {
  ChatIcon,
  MessageIcon,
  BoltIcon,
  ClockIcon,
  AlertIcon,
  HourglassIcon,
  CostIcon,
  GlobeIcon,
  WhatsAppSmallIcon,
  CalendarLinkIcon,
  CalendarCheckIcon,
  FunnelIcon,
  RegisterFormIcon,
} from "./StatIcons";
import { ConversationsTrendChart } from "./ConversationsTrendChart";
import { MessagesStackedChart } from "./MessagesStackedChart";
import { StageDistributionChart } from "./StageDistributionChart";
import { SalesDiagnosisPanel } from "./SalesDiagnosisPanel";
import { RangePills } from "./RangePills";
import { AgentSwitcher } from "../AgentSwitcher";
import { Card, ColumnChart, Donut, HeroBanner, KpiTile, Legend, SummaryList } from "../redes/DashboardParts";
import { LevelPill } from "../redes/kpiParts";
import type { Level } from "@/lib/contentKpis";
import type { SalesDiagnosis } from "@/lib/diagnosis";

type Status = "good" | "warning" | "critical" | "neutral";

const LEVEL: Record<Status, Level | null> = { good: "good", warning: "ok", critical: "weak", neutral: null };
/** The traffic-light word under a number ("Bien", "Atención", "Mejorar"); nothing when there is no data. */
const pill = (status: Status) => (LEVEL[status] ? <LevelPill level={LEVEL[status]!} /> : undefined);
const n0 = (n: number) => n.toLocaleString("es-CO");

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function formatMinutes(value: number | null): string {
  if (value === null) return "—";
  if (value < 1) return "<1 min";
  return value < 10 ? `${value.toFixed(1)} min` : `${Math.round(value)} min`;
}

function automationStatus(rate: number | null): Status {
  if (rate === null) return "neutral";
  if (rate >= 80) return "good";
  if (rate >= 50) return "warning";
  return "critical";
}

function errorStatus(rate: number | null): Status {
  if (rate === null) return "neutral";
  if (rate <= 2) return "good";
  if (rate <= 10) return "warning";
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

function conversionStatus(rate: number | null): Status {
  if (rate === null) return "neutral";
  if (rate >= 20) return "good";
  if (rate >= 5) return "warning";
  return "critical";
}

// Real spend, not the plan-tier estimate elsewhere in the app — see
// realAiCostUsd in lib/analytics.ts. "—" (not "$0.00") when there's no
// usage data yet for this range, so an empty range never reads as free.
function formatCostUsd(value: number | null): string {
  if (value === null) return "—";
  if (value < 0.01 && value > 0) return "<$0.01";
  return `$${value.toFixed(2)}`;
}

const RANGE_LABEL: Record<DateRangeKey, string> = {
  today: "Hoy",
  yesterday: "Ayer",
  "7d": "Últimos 7 días",
  "15d": "Últimos 15 días",
  "30d": "Últimos 30 días",
};


export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { id } = await params;
  const { range } = await searchParams;
  const rangeKey: DateRangeKey = range && isDateRangeKey(range) ? range : "30d";

  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { include: { agent: true } } },
  });

  if (!membership) notFound();
  const { business } = membership;

  const accessibleBusinesses = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { business: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const [analytics, sales] = await Promise.all([getBusinessAnalytics(id, rangeKey), getSalesSummary(id, rangeKey)]);

  const diagnosis =
    business.agent?.diagnosisReport && business.agent.diagnosisGeneratedAt
      ? {
          diagnosis: business.agent.diagnosisReport as unknown as SalesDiagnosis,
          generatedAt: business.agent.diagnosisGeneratedAt.toISOString(),
        }
      : null;

  const period = RANGE_LABEL[rangeKey];
  const isAgency = membership.role === "ADMIN";
  const messages = analytics.messagesByRole;
  const messageTotal = messages.cliente + messages.ia + messages.humano;
  const messageSlices = [
    { label: "Clientes", value: messages.cliente, color: "#3987e5" },
    { label: "IA", value: messages.ia, color: "#199e70" },
    { label: "Tu equipo", value: messages.humano, color: "#d95926" },
  ];
  const conversion = analytics.appointmentConversionRate;
  const views = analytics.websiteViews;
  // The site's funnel: everyone who came, and how many of them took each step.
  const siteSteps = [
    { key: "views", label: "Visitas", value: views },
    { key: "wa", label: "WhatsApp", value: analytics.websiteClicksWhatsapp },
    { key: "agenda", label: "Agenda", value: analytics.websiteClicksAgenda },
    { key: "leads", label: "Registros", value: analytics.websiteLeads },
  ];

  return (
    <div className="min-w-0 space-y-5 md:space-y-6">
      <header className="space-y-4">
        <Link href={`/dashboard/businesses/${id}`} className="text-sm text-ink-muted underline hover:text-ink">
          ← {business.name}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">KPIs</h1>
            <p className="mt-1 text-sm text-ink-muted">{period}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section="analytics" />
            <RangePills value={rangeKey} />
          </div>
        </div>
      </header>

      <HeroBanner
        icon={<ChatIcon />}
        label="Clientes nuevos"
        value={n0(analytics.newConversations)}
        badge={<span className="rounded-md bg-white/95 px-2 py-0.5 text-sm font-bold tabular-nums text-slate-700">{n0(analytics.totalConversations)} en total</span>}
        stats={[
          { label: "Mensajes", value: n0(messageTotal) },
          { label: "Activos en 24 h", value: n0(analytics.activeLast24h) },
          { label: "Registros de tu web", value: n0(analytics.websiteLeads) },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <KpiTile
          label="Citas agendadas"
          value={n0(analytics.appointmentsBooked)}
          tone="fb"
          icon={<CalendarCheckIcon />}
          hint="Citas con fecha dentro del período, agendadas por la IA o desde el CRM"
          footer={<span className="text-ink-muted">en el período</span>}
        />
        <KpiTile
          label="Conversión a cita"
          value={conversion === null ? "—" : `${Math.round(conversion)}%`}
          tone="ig"
          icon={<FunnelIcon />}
          hint="De cada 100 clientes nuevos, cuántos agendan. Meta: 20% o más"
          footer={pill(conversionStatus(conversion))}
        />
        <KpiTile
          label="Atendido por la IA"
          value={formatPercent(analytics.automationRate)}
          tone="amber"
          icon={<BoltIcon />}
          hint="De cada 100 respuestas, cuántas las contestó la IA sola. Meta: 80% o más"
          footer={pill(automationStatus(analytics.automationRate))}
        />
        <KpiTile
          label="Tiempo de respuesta"
          value={formatMinutes(analytics.responseTime.avgMinutes)}
          tone="violet"
          icon={<ClockIcon />}
          hint="Promedio hasta que el cliente recibe respuesta. Meta: menos de 5 min"
          footer={pill(responseTimeStatus(analytics.responseTime.avgMinutes))}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Resumen">
          <SummaryList
            rows={[
              { label: "Esperando respuesta", value: n0(analytics.awaitingReply), tone: "violet", icon: <HourglassIcon />, change: pill(awaitingReplyStatus(analytics.awaitingReply)) },
              { label: "Fallas técnicas", value: formatPercent(analytics.errorRate), tone: "amber", icon: <AlertIcon />, change: pill(errorStatus(analytics.errorRate)) },
              { label: "Clientes en total", value: n0(analytics.totalConversations), tone: "fb", icon: <ChatIcon />, change: null },
              { label: "Mensajes de la IA", value: n0(messages.ia), tone: "ig", icon: <MessageIcon />, change: null },
            ]}
          />
        </Card>
        <Card title="Mensajes">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Donut slices={messageSlices} center={n0(messageTotal)} sub="mensajes" />
            <Legend rows={messageSlices.map((s) => ({ label: s.label, value: n0(s.value), color: s.color }))} />
          </div>
        </Card>
        <Card title="Clientes por etapa del embudo">
          {analytics.stageDistribution.length === 0 ? (
            <p className="text-sm text-ink-muted">Todavía no tienes etapas configuradas en el CRM.</p>
          ) : (
            <StageDistributionChart stages={analytics.stageDistribution} />
          )}
        </Card>
      </div>

      {/* The daily charts get half a row each, so a week's days (or two) all fit under the bars. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Clientes nuevos por día">
          <ConversationsTrendChart data={analytics.conversationsTrend} />
        </Card>
        <Card title="Mensajes por día">
          <MessagesStackedChart data={analytics.messagesTrend} />
        </Card>
      </div>

      <SalesSection businessId={id} summary={sales} />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <KpiTile label="Visitas a tu web" value={n0(views)} tone="fb" icon={<GlobeIcon />} hint="Veces que se abrieron tus páginas" footer={<span className="text-ink-muted">en el período</span>} />
        <KpiTile
          label="Clics a WhatsApp"
          value={n0(analytics.websiteClicksWhatsapp)}
          tone="ig"
          icon={<WhatsAppSmallIcon />}
          hint="Visitantes que te escribieron desde la web"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteClicksWhatsapp / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
        <KpiTile
          label="Clics a tu agenda"
          value={n0(analytics.websiteClicksAgenda)}
          tone="amber"
          icon={<CalendarLinkIcon />}
          hint="Visitantes que fueron a tu agenda o enlace"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteClicksAgenda / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
        <KpiTile
          label="Registros"
          value={n0(analytics.websiteLeads)}
          tone="violet"
          icon={<RegisterFormIcon />}
          hint="Personas que dejaron su nombre y WhatsApp en tu formulario"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteLeads / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
      </div>

      <div className={`grid gap-4 ${isAgency ? "lg:grid-cols-2" : ""}`}>
        <Card title="Embudo de tu sitio web">
          {views > 0 ? (
            <ColumnChart
              color="var(--series-fb)"
              columns={siteSteps.map((st) => ({
                key: st.key,
                label: st.label,
                value: st.value,
                text: n0(st.value),
                hint: st.key === "views" ? undefined : `${Math.round((st.value / views) * 100)}% de las visitas`,
              }))}
            />
          ) : (
            <p className="text-sm text-ink-muted">Todavía no hay visitas en este período</p>
          )}
        </Card>
        {isAgency && (
          <Card title="Costo real de IA">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full text-white [&_svg]:h-5 [&_svg]:w-5" style={{ background: "#d99200" }} aria-hidden="true">
                <CostIcon />
              </span>
              <div>
                <p className="text-3xl font-bold tabular-nums text-ink">{formatCostUsd(analytics.realAiCostUsd)}</p>
                <p className="text-xs text-ink-muted">Solo lo ves tú (agencia) · detalle en Rentabilidad</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      <SalesDiagnosisPanel businessId={id} businessName={business.name} initialDiagnosis={diagnosis} />
    </div>
  );
}
