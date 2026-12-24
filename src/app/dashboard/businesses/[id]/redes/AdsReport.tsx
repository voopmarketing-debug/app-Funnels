import Link from "next/link";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { cpc, cpm, daysIn, frequency, linkCtr, objectiveLabel, roas } from "@/lib/metaSocial";
import { getAdsSection } from "@/lib/socialDashboard";
import type { DayRange } from "@/lib/socialRanges";
import { adviseCampaign, campaignOutcome, VERDICT_LABELS } from "@/lib/adsAdvice";
import { STATUS_STYLES } from "../analytics/StatTile";
import { CostIcon, CursorClickIcon, WhatsAppSmallIcon } from "../analytics/StatIcons";
import { EyeIcon, RepeatIcon, TargetIcon, TrendIcon, UsersIcon } from "./icons";
import { Card, Change, Donut, KpiTile, Legend, SummaryList } from "./DashboardParts";
import { AdsTrendChart, EventChart, type EventOption } from "./AdsTrendChart";
import { CampaignList, type CampaignCard } from "./CampaignList";
import { RefreshButton } from "./controls";
import { moneyFormatter } from "./format";
import { SectionError, dec, fmt, type Status } from "./ui";

// The Anuncios tab: what to do in one sentence, each campaign with its action, and then every number of the account.

function StatusPill({ status }: { status: Status }) {
  const s = STATUS_STYLES[status];
  return (
    <span className="pn-chip" data-tono={status === "good" ? "lima" : status === "warning" ? "gris" : status === "critical" ? "coral" : undefined}>
      {s.label}
    </span>
  );
}

/** What to do first, in one sentence, counting only the campaigns that are running. */
function headline(cards: CampaignCard[]): string {
  const running = cards.filter((c) => c.status == null || c.status === "ACTIVE");
  const count = (v: CampaignCard["verdict"]) => running.filter((c) => c.verdict === v).length;
  const pause = count("pausar");
  const adjust = count("optimizar");
  const scale = count("escalar");
  const of = (n: number) => (n === 1 ? "una campaña" : `${n} campañas`);
  if (running.length === 0) return "No tienes campañas encendidas.";
  if (pause && adjust) return `Pausa ${of(pause)} y ajusta ${adjust === 1 ? "otra" : `otras ${adjust}`}.`;
  if (pause) return `Pausa ${of(pause)}: no está${pause === 1 ? "" : "n"} rindiendo.`;
  if (adjust) return `Ajusta ${of(adjust)} para gastar mejor.`;
  if (scale) return `Súbele el presupuesto a ${of(scale)}.`;
  if (count("mantener")) return "Tus campañas van bien. Déjalas trabajar.";
  return "Todavía faltan datos para decirte qué hacer.";
}

const updatedLabel = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "Actualizado ahora";
  return `Actualizado hace ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}`;
};

export async function AdsReport({ businessId, range, canManage, accountId, accountName }: { businessId: string; range: DayRange; canManage: boolean; accountId: string; accountName: string | null }) {
  const section = await getAdsSection(businessId, range);
  if (section.throttled) {
    return <SectionError error="Consultaste muchas fechas seguidas. Espera unos minutos o vuelve a unas fechas que ya hayas visto." />;
  }
  if (section.needsReconnect) {
    return (
      <EmptyState
        scene="redes"
        title="Tu conexión con Facebook venció"
        actions={
          canManage && (
            <a href={`/api/social/meta/connect?businessId=${businessId}`} className="pn-btn pn-btn-lima">
              Reconectar con Facebook
            </a>
          )
        }
      >
        Meta pide iniciar sesión de nuevo cada cierto tiempo. Reconecta y tus anuncios vuelven solos.
      </EmptyState>
    );
  }
  if (!section.ads) return null;
  if (!section.ads.ok) return <SectionError error={section.ads.error} />;

  const ads = section.ads.data;
  const money = moneyFormatter(ads.currency);
  const totalSpend = ads.campaigns.reduce((a, c) => a + c.spend, 0);
  const cards: CampaignCard[] = ads.campaigns.map((c) => {
    const advice = adviseCampaign(c, ads.campaigns, ads.totals);
    return {
      id: c.id,
      name: c.name,
      status: c.status ?? null,
      objective: objectiveLabel(c.objective),
      spend: c.spend,
      share: totalSpend > 0 ? c.spend / totalSpend : 0,
      outcome: campaignOutcome(c),
      verdict: advice.verdict,
      verdictLabel: VERDICT_LABELS[advice.verdict],
      tips: advice.tips,
      linkCtr: linkCtr(c),
      cpc: c.linkClicks ? c.spend / c.linkClicks : null,
      cpm: cpm(c),
      frequency: frequency(c),
      reach: c.reach,
      impressions: c.impressions,
      roas: roas(c),
      updatedAt: c.updatedAt,
    };
  });

  // What the account got, in the words the owner uses: conversations when
  // the ads start chats, otherwise clicks to the link.
  const conversations = ads.totals.conversations ?? 0;
  const main =
    conversations > 0
      ? { count: conversations, prev: ads.previous.conversations ?? 0, label: "Conversaciones", plural: "conversaciones", singular: "conversación", each: "Cada conversación", hint: "Personas que te escribieron por WhatsApp o Messenger gracias al anuncio" }
      : { count: ads.totals.linkClicks ?? 0, prev: ads.previous.linkClicks ?? 0, label: "Clics a tu enlace", plural: "clics a tu enlace", singular: "clic", each: "Cada clic", hint: "Personas que fueron a tu WhatsApp o tu web desde el anuncio" };
  const mainCost = main.count ? ads.totals.spend / main.count : null;
  const prevCost = main.prev ? ads.previous.spend / main.prev : null;
  const roasValue = roas(ads.totals);
  const adsLinkCtr = linkCtr(ads.totals);
  const adsFreq = frequency(ads.totals);

  // Every kind of result the account got in these dates, to pick which one to chart.
  const events: EventOption[] = (
    [
      { key: "conversations", label: "Conversaciones (mensajes)", total: ads.totals.conversations ?? 0 },
      { key: "purchases", label: "Compras", total: ads.totals.purchases ?? 0 },
      { key: "leads", label: "Clientes potenciales", total: ads.totals.leads ?? 0 },
      { key: "linkClicks", label: "Tráfico (clics al enlace)", total: ads.totals.linkClicks ?? 0 },
      { key: "registrations", label: "Registros", total: ads.totals.registrations ?? 0 },
      { key: "addToCart", label: "Agregados al carrito", total: ads.totals.addToCart ?? 0 },
    ] satisfies EventOption[]
  ).filter((e) => e.total > 0 || e.key === "linkClicks");
  // Spend per campaign: the four biggest and the rest together.
  const DONUT_COLORS = ["var(--series-fb)", "var(--series-ig)", "#8f978c", "#c6ccc0"];
  const bySpend = [...ads.campaigns].filter((c) => c.spend > 0).sort((a, b) => b.spend - a.spend);
  const slices = bySpend.slice(0, 4).map((c, i) => ({ label: c.name, value: c.spend, color: DONUT_COLORS[i] }));
  const rest = bySpend.slice(4).reduce((a, c) => a + c.spend, 0);
  if (rest > 0) slices.push({ label: "Otras campañas", value: rest, color: "#5a6157" });
  const ctrStatus: Status = adsLinkCtr == null ? "neutral" : adsLinkCtr >= 1 ? "good" : adsLinkCtr >= 0.6 ? "warning" : "critical";
  const freqStatus: Status = adsFreq == null ? "neutral" : adsFreq <= 2.5 ? "good" : adsFreq <= 3.5 ? "warning" : "critical";
  const cpcNow = ads.totals.linkClicks ? ads.totals.spend / ads.totals.linkClicks : cpc(ads.totals);
  const cpcPrev = ads.previous.linkClicks ? ads.previous.spend / ads.previous.linkClicks : cpc(ads.previous);

  return (
    <>
      <section className="pn-card pn-lima rd-consejo">
        <div>
          <h2>{headline(cards)}</h2>
          <p>Es lo primero que haríamos con tus anuncios.</p>
        </div>
        <dl className="pn-gran-d">
          <div>
            <dd>{money(ads.totals.spend)}</dd>
            <dt>Invertiste</dt>
          </div>
          <div>
            <dd>{fmt(main.count)}</dd>
            <dt>{main.label}</dt>
          </div>
          <div>
            <dd>{money(mainCost)}</dd>
            <dt>{main.each} te cuesta</dt>
          </div>
        </dl>
      </section>

      <CampaignList campaigns={cards} currency={ads.currency} accountId={accountId} />

      <section className="pn-card pn-gris rd-comentarios">
        <Icon name="chat" size={26} />
        <p>
          <b>Comentarios de tus anuncios</b>
          <span>Respóndelos aquí o deja que se contesten solos.</span>
        </p>
        <Link href={`/dashboard/businesses/${businessId}/redes/comentarios/automaticas`} className="pn-btn" data-tono="blanco">
          <Icon name="bolt" /> Respuestas automáticas
        </Link>
        <Link href={`/dashboard/businesses/${businessId}/redes/comentarios`} className="pn-btn">
          Responder
        </Link>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <h2 className="text-xl font-semibold tracking-tight">Tus números</h2>
        <RefreshButton businessId={businessId} updatedLabel={[accountName, updatedLabel(section.fetchedAt ?? new Date().toISOString())].filter(Boolean).join(" · ")} />
      </div>

      <div className="pn-rejilla">
        <KpiTile label={main.label} value={fmt(main.count)} now={main.count} before={main.prev} tone="fb" icon={conversations > 0 ? <WhatsAppSmallIcon /> : <CursorClickIcon />} hint={main.hint} />
        <KpiTile label={main.each} value={money(mainCost)} now={mainCost} before={prevCost} invert tone="ig" icon={<TargetIcon />} hint="Lo que pagaste en promedio por cada uno. Mientras más bajo, mejor." />
        {roasValue != null ? (
          <KpiTile label="Ventas por cada $1" value={`${dec(roasValue, 1)}x`} tone="amber" icon={<TrendIcon />} hint="Cuánto vendiste por cada peso invertido. Meta: 3x o más." />
        ) : (
          <KpiTile label="Personas alcanzadas" value={fmt(ads.totals.reach)} now={ads.totals.reach} before={ads.previous.reach} tone="amber" icon={<UsersIcon />} hint="Personas distintas que vieron tus anuncios" />
        )}
        <KpiTile label="Impresiones" value={fmt(ads.totals.impressions)} now={ads.totals.impressions} before={ads.previous.impressions} tone="violet" icon={<EyeIcon />} hint="Veces que se mostraron tus anuncios" />
      </div>

      <div className="rd-dos">
        <Card title="Resumen">
          <SummaryList
            rows={[
              { label: "CTR al enlace", value: adsLinkCtr == null ? "—" : `${dec(adsLinkCtr)}%`, tone: "fb", icon: <CursorClickIcon />, change: <StatusPill status={ctrStatus} /> },
              { label: "CPC", value: money(cpcNow), tone: "amber", icon: <CostIcon />, change: <Change now={cpcNow} before={cpcPrev} invert /> },
              { label: "CPM", value: money(cpm(ads.totals)), tone: "violet", icon: <EyeIcon />, change: <Change now={cpm(ads.totals)} before={cpm(ads.previous)} invert /> },
              { label: "Frecuencia", value: dec(adsFreq, 1), tone: "accent", icon: <RepeatIcon />, change: <StatusPill status={freqStatus} /> },
              ...(roasValue != null ? [{ label: "Personas alcanzadas", value: fmt(ads.totals.reach), tone: "ig" as const, icon: <UsersIcon />, change: <Change now={ads.totals.reach} before={ads.previous.reach} /> }] : []),
            ]}
          />
        </Card>
        <Card title="Inversión por campaña">
          {slices.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Donut slices={slices} center={`${cards.length}`} sub={cards.length === 1 ? "campaña" : "campañas"} />
              <Legend rows={slices.map((s) => ({ label: s.label, value: `${Math.round((s.value / totalSpend) * 100)}%`, color: s.color }))} />
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Sin inversión en estas fechas</p>
          )}
        </Card>
      </div>

      <div className="rd-dos">
        <Card title="Inversión por día">
          <AdsTrendChart days={daysIn(range)} daily={ads.daily} currency={ads.currency} metric="spend" color="var(--series-fb)" />
        </Card>
        <Card title="Resultados por día">
          <EventChart days={daysIn(range)} daily={ads.daily} currency={ads.currency} spend={ads.totals.spend} events={events} initial={conversations > 0 ? "conversations" : "linkClicks"} />
        </Card>
      </div>
    </>
  );
}
