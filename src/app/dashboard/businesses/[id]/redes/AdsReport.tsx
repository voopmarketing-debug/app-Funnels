import { cpc, cpm, daysIn, frequency, linkCtr, objectiveLabel, roas } from "@/lib/metaSocial";
import { getAdsSection } from "@/lib/socialDashboard";
import type { DayRange } from "@/lib/socialRanges";
import { adsHighlights, adviseCampaign, campaignOutcome, VERDICT_LABELS } from "@/lib/adsAdvice";
import { STATUS_STYLES } from "../analytics/StatTile";
import { CostIcon, CursorClickIcon, WhatsAppSmallIcon } from "../analytics/StatIcons";
import { EyeIcon, RepeatIcon, TargetIcon, TrendIcon, UsersIcon } from "./icons";
import { Card, Change, Donut, KpiTile, Legend, SummaryList } from "./DashboardParts";
import { AdsTrendChart } from "./AdsTrendChart";
import { CampaignList, type CampaignCard } from "./CampaignList";
import { RefreshButton } from "./controls";
import { moneyFormatter } from "./format";
import { SectionError, dec, fmt, type Status } from "./ui";

// The Anuncios tab: every number of the ad account in one block at the top,
// then what to do (in words), when the money went, and each campaign.

function StatusPill({ status }: { status: Status }) {
  const s = STATUS_STYLES[status];
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: s.bg, color: s.fg }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.dot }} />
      {s.label}
    </span>
  );
}

/** Same gradient banner as the followers one in Métricas, with what was invested. */
function SpendBanner({ spend, before, main }: { spend: string; before: { now: number; prev: number }; main: { label: string; count: string; each: string; cost: string }[] }) {
  const pct = before.prev > 0 ? ((before.now - before.prev) / before.prev) * 100 : null;
  return (
    <section className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-3xl px-5 py-5 text-white shadow-lg md:px-8" style={{ background: "linear-gradient(115deg, var(--series-fb), var(--series-ig))" }}>
      <div className="flex min-w-0 items-center gap-4">
        <span className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-white/95 [&_svg]:h-7 [&_svg]:w-7" style={{ color: "var(--series-ig)" }} aria-hidden="true">
          <CostIcon />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-white/85">Invertiste</p>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-4xl font-bold tabular-nums leading-none md:text-5xl">{spend}</span>
            {pct != null && Number.isFinite(pct) && Math.abs(pct) >= 0.05 && (
              <span className="rounded-md bg-white/95 px-2 py-0.5 text-sm font-bold tabular-nums text-slate-700">
                {pct >= 0 ? "▲ " : "▼ "}
                {Math.abs(pct).toFixed(1).replace(".", ",")}%
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="ml-auto flex flex-wrap gap-x-8 gap-y-2">
        {main.map((m) => (
          <div key={m.label} className="text-right">
            <p className="text-xs font-medium text-white/85">{m.label}</p>
            <p className="text-2xl font-bold tabular-nums leading-tight">{m.count}</p>
            <p className="text-xs text-white/85">{m.each}: {m.cost}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const updatedLabel = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "Actualizado ahora";
  return `Actualizado hace ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}`;
};

export async function AdsReport({ businessId, range, canManage }: { businessId: string; range: DayRange; canManage: boolean }) {
  const section = await getAdsSection(businessId, range);
  if (section.throttled) {
    return <SectionError error="Consultaste muchas fechas seguidas. Espera unos minutos o vuelve a unas fechas que ya hayas visto." />;
  }
  if (section.needsReconnect) {
    return (
      <div className="fl-card-hero space-y-3 p-5">
        <h2 className="text-base font-semibold">Tu conexión con Facebook venció</h2>
        <p className="text-sm text-ink-muted">Meta pide volver a iniciar sesión cada cierto tiempo. Reconecta y tus anuncios vuelven solos.</p>
        {canManage && (
          <a href={`/api/social/meta/connect?businessId=${businessId}`} className="inline-block rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover">
            Reconectar con Facebook
          </a>
        )}
      </div>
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
  const highlights = adsHighlights(ads.campaigns, ads.totals, (n) => money(n));

  // Spend per campaign: the four biggest and the rest together.
  const DONUT_COLORS = ["var(--series-fb)", "var(--series-ig)", "#d99200", "#7c5cf0"];
  const bySpend = [...ads.campaigns].filter((c) => c.spend > 0).sort((a, b) => b.spend - a.spend);
  const slices = bySpend.slice(0, 4).map((c, i) => ({ label: c.name, value: c.spend, color: DONUT_COLORS[i] }));
  const rest = bySpend.slice(4).reduce((a, c) => a + c.spend, 0);
  if (rest > 0) slices.push({ label: "Otras campañas", value: rest, color: "#8b95a5" });
  const ctrStatus: Status = adsLinkCtr == null ? "neutral" : adsLinkCtr >= 1 ? "good" : adsLinkCtr >= 0.6 ? "warning" : "critical";
  const freqStatus: Status = adsFreq == null ? "neutral" : adsFreq <= 2.5 ? "good" : adsFreq <= 3.5 ? "warning" : "critical";
  const cpcNow = ads.totals.linkClicks ? ads.totals.spend / ads.totals.linkClicks : cpc(ads.totals);
  const cpcPrev = ads.previous.linkClicks ? ads.previous.spend / ads.previous.linkClicks : cpc(ads.previous);

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex justify-end">
        <RefreshButton businessId={businessId} updatedLabel={updatedLabel(section.fetchedAt ?? new Date().toISOString())} />
      </div>

      <SpendBanner
        spend={money(ads.totals.spend)}
        before={{ now: ads.totals.spend, prev: ads.previous.spend }}
        main={[{ label: main.label, count: fmt(main.count), each: main.each, cost: money(mainCost) }]}
      />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <KpiTile label={main.label} value={fmt(main.count)} now={main.count} before={main.prev} tone="fb" icon={conversations > 0 ? <WhatsAppSmallIcon /> : <CursorClickIcon />} hint={main.hint} />
        <KpiTile label={main.each} value={money(mainCost)} now={mainCost} before={prevCost} invert tone="ig" icon={<TargetIcon />} hint="Lo que pagaste en promedio por cada uno. Mientras más bajo, mejor." />
        {roasValue != null ? (
          <KpiTile label="Ventas por cada $1" value={`${dec(roasValue, 1)}x`} tone="amber" icon={<TrendIcon />} hint="Cuánto vendiste por cada peso invertido. Meta: 3x o más." />
        ) : (
          <KpiTile label="Personas alcanzadas" value={fmt(ads.totals.reach)} now={ads.totals.reach} before={ads.previous.reach} tone="amber" icon={<UsersIcon />} hint="Personas distintas que vieron tus anuncios" />
        )}
        <KpiTile label="Impresiones" value={fmt(ads.totals.impressions)} now={ads.totals.impressions} before={ads.previous.impressions} tone="violet" icon={<EyeIcon />} hint="Veces que se mostraron tus anuncios" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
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
        <Card title="Qué hacer">
          {highlights.length > 0 ? (
            <ul className="space-y-2.5">
              {highlights.map((h, i) => (
                <li key={i} className="flex gap-2.5 text-sm leading-snug text-ink">
                  <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: h.tone === "good" ? "#0ca30c" : h.tone === "bad" ? "#d03b3b" : "#fab219" }} />
                  <span>{h.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              {ads.totals.spend > 0 ? "Sin recomendaciones por ahora." : "No invertiste en estas fechas. Elige otras arriba (por ejemplo, Últimos 12 meses)."}
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Inversión por día">
          <AdsTrendChart days={daysIn(range)} daily={ads.daily} currency={ads.currency} metric="spend" color="var(--series-fb)" />
        </Card>
        <Card title={`${main.label} por día`}>
          <AdsTrendChart days={daysIn(range)} daily={ads.daily} currency={ads.currency} metric={conversations > 0 ? "conversations" : "linkClicks"} color="var(--series-ig)" />
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-ink">Tus campañas</h2>
        <CampaignList campaigns={cards} currency={ads.currency} />
      </section>
    </div>
  );
}
