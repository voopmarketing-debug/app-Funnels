import { getCreativesSection } from "@/lib/socialDashboard";
import { rangeLabel, type DayRange } from "@/lib/socialRanges";
import {
  THRESHOLDS,
  accountCreativeKpis,
  accountVideoFunnel,
  adviseCreative,
  costPerConversation,
  creativeHighlights,
  holdRate,
  hookRate,
  levelOf,
  linkClickRate,
  readSegments,
  retentionSteps,
  scoreContext,
  scoreLabel,
  segmentTips,
  type Level,
  type Segment,
} from "@/lib/contentKpis";
import { CursorClickIcon } from "../analytics/StatIcons";
import { EyeIcon, PercentIcon, TargetIcon } from "./icons";
import { Card, ColumnChart, KpiTile, SummaryList } from "./DashboardParts";
import { CreativeList, type CreativeCard } from "./CreativeList";
import { BarList, LevelPill, Note, ToneList, type BarRow } from "./kpiParts";
import { moneyFormatter } from "./format";
import { ChartCard, Section, SectionError, dec } from "./ui";

// Anuncios, below the account totals: each ad with its video funnel and what
// to do about it, then who the ads reach and where they work best.

const pctText = (n: number | null) => (n == null ? "—" : `${n < 10 ? dec(n, 1) : Math.round(n)}%`);

function SegmentCard({ title, subtitle, segments, money, what }: { title: string; subtitle: string; segments: Segment[]; money: (n: number) => string; what: string }) {
  const reading = readSegments(segments);
  if (reading.rows.length === 0) return null;
  const rows: BarRow[] = reading.rows.slice(0, 8).map((r) => ({
    key: r.key,
    label: r.label,
    pct: r.spendShare * 100,
    value: money(r.spend),
    note: reading.unit && r.cost != null ? `${money(r.cost)} por ${reading.unit}` : reading.unit ? `ninguna ${reading.unit}` : undefined,
    badge: reading.best?.key === r.key ? { text: "La más barata", tone: "good" } : reading.worst?.key === r.key ? { text: "Revisar", tone: "bad" } : undefined,
  }));
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <div className="space-y-4">
        <BarList rows={rows} />
        <ToneList items={segmentTips(reading, money, what)} className="border-t border-border pt-3" />
      </div>
    </ChartCard>
  );
}

export async function CreativesReport({ businessId, range, currency }: { businessId: string; range: DayRange; currency: string }) {
  const section = await getCreativesSection(businessId, range);
  if (section.throttled || section.needsReconnect || (!section.creatives && !section.audience && !section.placements)) return null;

  const money = moneyFormatter(currency);
  const m = (n: number) => money(n);

  let creativesBlock: React.ReactNode = null;
  if (section.creatives) {
    if (!section.creatives.ok) {
      creativesBlock = <SectionError error={section.creatives.error} />;
    } else if (section.creatives.data.length === 0) {
      creativesBlock = <p className="fl-card p-6 text-center text-sm text-ink-muted">Ningún anuncio tuvo inversión en estas fechas.</p>;
    } else {
      const list = section.creatives.data;
      const ctx = scoreContext(list.map((c) => c.numbers));
      const totalSpend = list.reduce((a, c) => a + c.numbers.spend, 0);
      const entries = list.map((c) => ({ name: c.name, numbers: c.numbers, advice: adviseCreative(c.numbers, ctx) }));
      const cards: CreativeCard[] = list.map((c, i) => {
        const advice = entries[i].advice;
        const hook = hookRate(c.numbers);
        const hold = holdRate(c.numbers);
        const ctr = linkClickRate(c.numbers);
        const factor = (key: string) => advice.factors.find((f) => f.key === key)?.level ?? null;
        return {
          id: c.id,
          name: c.name,
          campaignName: c.campaignName,
          status: c.status,
          thumbnail: c.thumbnail,
          isVideo: c.isVideo,
          spend: c.numbers.spend,
          share: totalSpend > 0 ? c.numbers.spend / totalSpend : 0,
          verdict: advice.verdict,
          verdictLabel: advice.verdictLabel,
          score: advice.score,
          scoreLabel: advice.score == null ? null : scoreLabel(advice.score),
          hook,
          hookLevel: hook == null ? null : levelOf(hook, THRESHOLDS.hook),
          hold,
          holdLevel: hold == null ? null : levelOf(hold, THRESHOLDS.hold),
          ctr,
          ctrLevel: factor("ctr"),
          cost: costPerConversation(c.numbers),
          costLevel: factor("cost"),
          conversations: c.numbers.conversations,
          frequency: c.numbers.frequency,
          frequencyLevel: factor("frequency"),
          avgWatchSeconds: c.numbers.video?.avgWatchSeconds ?? null,
          retention: retentionSteps(c.numbers.video),
          rankings: c.rankings,
          actions: advice.actions,
        };
      });
      const kpis = accountCreativeKpis(list.map((c) => c.numbers));
      const funnel = accountVideoFunnel(list.map((c) => c.numbers));
      const scored = entries.filter((e) => e.advice.score != null);
      const avgScore = scored.length ? Math.round(scored.reduce((a, e) => a + (e.advice.score ?? 0) * e.numbers.spend, 0) / scored.reduce((a, e) => a + e.numbers.spend, 0)) : null;
      const highlights = creativeHighlights(entries, m);

      creativesBlock = (
        <>
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <KpiTile
              label="Gancho · 3 seg"
              value={pctText(kpis.hook)}
              tone="fb"
              icon={<EyeIcon />}
              hint="De cada 100 que ven tu video, cuántos se detienen 3 segundos. Referencia: 25% o más."
              footer={kpis.hook == null ? null : <LevelPill level={levelOf(kpis.hook, THRESHOLDS.hook)} />}
            />
            {(["25%", "50%", "100%"] as const).map((label, i) => {
              const step = funnel.steps.find((s) => s.label === label);
              return (
                <KpiTile
                  key={label}
                  label={`Vieron el ${label}`}
                  value={pctText(step?.pct ?? null)}
                  tone={(["ig", "amber", "violet"] as const)[i]}
                  icon={<PercentIcon />}
                  hint={`De los que se detienen 3 segundos, cuántos llegan al ${label} del video`}
                  footer={<span className="text-ink-muted">de los que ven 3 seg</span>}
                />
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Embudo de tus videos">
              {funnel.steps.length > 0 ? (
                <ColumnChart
                  color="var(--series-fb)"
                  columns={[
                    { key: "3s", label: "3 seg", value: 100, text: "100%" },
                    ...funnel.steps.map((s) => ({ key: s.label, label: s.label, value: s.pct, text: pctText(s.pct), best: false })),
                  ]}
                />
              ) : (
                <p className="text-sm text-ink-muted">Todavía no hay videos con suficientes vistas</p>
              )}
            </Card>
            <Card title="Resumen">
              <SummaryList
                rows={[
                  { label: "Retención (hasta el final)", value: pctText(kpis.hold), tone: "violet", icon: <PercentIcon />, change: kpis.hold == null ? null : <LevelPill level={levelOf(kpis.hold, THRESHOLDS.hold)} /> },
                  { label: "Clics al enlace", value: kpis.ctr == null ? "—" : `${dec(kpis.ctr, 2)}%`, tone: "accent", icon: <CursorClickIcon />, change: kpis.ctr == null ? null : <LevelPill level={levelOf(kpis.ctr, THRESHOLDS.ctr)} /> },
                  { label: "Nota de tus anuncios", value: avgScore == null ? "—" : `${avgScore}`, tone: "amber", icon: <TargetIcon />, change: avgScore == null ? null : <span className="text-ink-muted">{scoreLabel(avgScore)}</span> },
                  { label: "Videos con datos", value: String(funnel.videos), tone: "fb", icon: <EyeIcon />, change: null },
                ]}
              />
            </Card>
            <Card title="Qué hacer">
              {highlights.length > 0 ? <ToneList items={highlights} /> : <p className="text-sm text-ink-muted">Sin recomendaciones por ahora.</p>}
            </Card>
          </div>

          <CreativeList creatives={cards} currency={currency} />

          <details className="group rounded-xl border border-border bg-surface px-4 py-3 text-sm text-ink-muted">
            <summary className="cursor-pointer list-none font-semibold text-ink">¿Cómo se calcula la nota y qué es «bueno»?</summary>
            <div className="space-y-2 pt-3 leading-relaxed">
              <p>
                La nota junta lo que se puede medir de cada anuncio: gancho, retención, clics al enlace, costo por conversación (comparado con tus otros anuncios) y frecuencia. Cada parte suma 100 puntos si está bien, 60 si es aceptable y 20 si hay que mejorarla.
              </p>
              <p>
                Los valores de referencia son los que usa quien maneja anuncios a diario, no cifras que publique Meta: gancho {THRESHOLDS.hook.good}% o más, retención {THRESHOLDS.hold.good}% o más, clics {THRESHOLDS.ctr.good}% o más y frecuencia menor a {THRESHOLDS.frequency.watch}. Úsalos como guía y compáralos con tus propios resultados.
              </p>
              <p>Un anuncio con menos de 1.000 impresiones no recibe nota: todavía hay muy pocos datos.</p>
            </div>
          </details>
        </>
      );
    }
  }

  const audience = section.audience?.ok ? section.audience.data : null;
  const placements = section.placements?.ok ? section.placements.data : null;
  const hasWho = (audience && (audience.age.length || audience.gender.length)) || (placements && placements.length);

  return (
    <>
      {creativesBlock && (
        <Section title="Tus anuncios, uno por uno" subtitle={`${rangeLabel(range)} · los de mayor inversión. Cada uno con su gancho, su retención y qué hacer con él para mejorar.`}>
          {creativesBlock}
        </Section>
      )}

      {hasWho && (
        <Section title="¿A quién le llegan tus anuncios y dónde funcionan?" subtitle="Quiénes los ven, cuánto cuesta cada conversación con cada grupo y en qué lugar de Facebook e Instagram rinden mejor.">
          <div className="grid gap-4 lg:grid-cols-2">
            {audience && audience.age.length > 0 && <SegmentCard title="Por edad" subtitle="Cuánto invertiste en cada rango y qué te costó cada conversación." segments={audience.age} money={m} what="El grupo de edad" />}
            {audience && audience.gender.length > 0 && <SegmentCard title="Por género" subtitle="Quién ve tus anuncios y quién te escribe." segments={audience.gender} money={m} what="El grupo" />}
            {placements && placements.length > 0 && <SegmentCard title="Por lugar donde se mostró" subtitle="Reels, Historias, Feed… cada lugar rinde distinto. Pasa presupuesto al que mejor funciona." segments={placements} money={m} what="El lugar" />}
          </div>
          {section.audience && !section.audience.ok && <SectionError error={section.audience.error} />}
          <Note>Meta agrupa estas cifras por persona que vio el anuncio, no por cliente. Con pocas conversaciones las diferencias entre grupos pueden ser casualidad: decide con calma cuando cada grupo tenga al menos 3 conversaciones.</Note>
        </Section>
      )}
    </>
  );
}
