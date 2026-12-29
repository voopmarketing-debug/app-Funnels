import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getBusinessAnalytics, isDateRangeKey, type DateRangeKey } from "@/lib/analytics";
import { getSalesSummary } from "@/lib/salesMetrics";
import { ENOUGH_TO_JUDGE, getCustomerFunnel } from "@/lib/customerFunnel";
import { getAppointmentsList } from "@/lib/appointmentsList";
import { PageHead } from "@/app/dashboard/PageHead";
import { CustomerFunnel, FunnelTip } from "./CustomerFunnel";
import { SalesSection } from "./SalesSection";
import { AppointmentsCard } from "./AppointmentsCard";
import {
  ChatIcon,
  MessageIcon,
  BoltIcon,
  ClockIcon,
  AlertIcon,
  HourglassIcon,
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
import { Card, Donut, KpiTile, Legend, SummaryList } from "../redes/DashboardParts";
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

  const [analytics, sales, appointments, funnel] = await Promise.all([getBusinessAnalytics(id, rangeKey), getSalesSummary(id, rangeKey), getAppointmentsList(id, rangeKey), getCustomerFunnel(id, rangeKey)]);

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
    { label: "Clientes", value: messages.cliente, color: "#e4e7e0" },
    { label: "IA", value: messages.ia, color: "#b5ff2b" },
    { label: "Tu equipo", value: messages.humano, color: "#7d857a" },
  ];
  // The same people as the funnel at the top: the ones who wrote for the first time in the period.
  const newCustomers = analytics.newConversations;
  const conversion = newCustomers >= ENOUGH_TO_JUDGE ? analytics.appointmentConversionRate : null;
  const views = analytics.websiteViews;
  return (
    <div className="pn-pagina">
      <PageHead title="KPIs">
        <AgentSwitcher businesses={accessibleBusinesses.map((m) => m.business)} currentId={id} section="analytics" />
        <RangePills value={rangeKey} />
      </PageHead>

      <CustomerFunnel steps={funnel} />

      <div className="kp-fila">
        <KpiTile
          label="Atendido por la IA"
          value={formatPercent(analytics.automationRate)}
          icon={<BoltIcon />}
          hint="De cada 100 respuestas, cuántas las contestó la IA sola. Meta: 80% o más"
          footer={pill(automationStatus(analytics.automationRate))}
        />
        <KpiTile
          label="Responde en"
          value={formatMinutes(analytics.responseTime.avgMinutes)}
          icon={<ClockIcon />}
          hint="Promedio hasta que el cliente recibe respuesta. Meta: menos de 5 min"
          footer={pill(responseTimeStatus(analytics.responseTime.avgMinutes))}
        />
        <KpiTile
          label="Esperando respuesta"
          value={n0(analytics.awaitingReply)}
          icon={<HourglassIcon />}
          hint="Clientes que escribieron y nadie les ha respondido"
          footer={pill(awaitingReplyStatus(analytics.awaitingReply))}
        />
        <FunnelTip businessId={id} steps={funnel} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <AppointmentsCard businessId={id} period={appointments.period} upcoming={appointments.upcoming} periodLabel={period} />
        <Card title="Resumen">
          <SummaryList
            rows={[
              { label: "Citas en el período", value: n0(analytics.appointmentsBooked), icon: <CalendarCheckIcon />, change: null },
              { label: "Clientes nuevos que agendaron", value: newCustomers === 0 ? "—" : `${n0(analytics.newConversationsBooked)} de ${n0(newCustomers)}`, icon: <FunnelIcon />, change: pill(conversionStatus(conversion)) },
              { label: "Fallas técnicas", value: formatPercent(analytics.errorRate), icon: <AlertIcon />, change: pill(errorStatus(analytics.errorRate)) },
              { label: "Clientes en total", value: n0(analytics.totalConversations), icon: <ChatIcon />, change: null },
              { label: "Activos en 24 h", value: n0(analytics.activeLast24h), icon: <MessageIcon />, change: null },
            ]}
          />
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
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
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Clientes nuevos por día">
          <ConversationsTrendChart data={analytics.conversationsTrend} />
        </Card>
        <Card title="Mensajes por día">
          <MessagesStackedChart data={analytics.messagesTrend} />
        </Card>
      </div>

      <SalesSection businessId={id} summary={sales} />

      <div className="pn-rejilla">
        <KpiTile label="Visitas a tu web" value={n0(views)} icon={<GlobeIcon />} hint="Veces que se abrieron tus páginas" footer={<span className="text-ink-muted">en el período</span>} />
        <KpiTile
          label="Clics a WhatsApp"
          value={n0(analytics.websiteClicksWhatsapp)}
          icon={<WhatsAppSmallIcon />}
          hint="Visitantes que te escribieron desde la web"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteClicksWhatsapp / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
        <KpiTile
          label="Clics a tu agenda"
          value={n0(analytics.websiteClicksAgenda)}
          icon={<CalendarLinkIcon />}
          hint="Visitantes que fueron a tu agenda o enlace"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteClicksAgenda / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
        <KpiTile
          label="Registros"
          value={n0(analytics.websiteLeads)}
          icon={<RegisterFormIcon />}
          hint="Personas que dejaron su nombre y WhatsApp en tu formulario"
          footer={<span className="text-ink-muted">{views > 0 ? `${Math.round((analytics.websiteLeads / views) * 100)}% de las visitas` : "sin visitas"}</span>}
        />
      </div>

      {isAgency && (
        <Card>
          <p className="flex flex-wrap items-baseline justify-between gap-2">
            <span>
              <span className="pn-t">Costo real de IA</span>
              <span className="ml-2 text-sm text-ink-muted">Solo lo ves tú. El detalle está en Rentabilidad.</span>
            </span>
            <span className="text-2xl font-semibold tabular-nums tracking-tight">{formatCostUsd(analytics.realAiCostUsd)}</span>
          </p>
        </Card>
      )}

      <SalesDiagnosisPanel businessId={id} businessName={business.name} initialDiagnosis={diagnosis} />
    </div>
  );
}
