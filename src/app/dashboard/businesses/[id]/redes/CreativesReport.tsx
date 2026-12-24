import { getCreativesSection } from "@/lib/socialDashboard";
import { rangeLabel, type DayRange } from "@/lib/socialRanges";
import {
  MIN_VIDEO_VIEWS,
  THRESHOLDS,
  accountCreativeKpis,
  accountVideoFunnel,
  adviseCreative,
  costPerConversation,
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
import { CreativeExplorer, type CreativeCard } from "./CreativeExplorer";
import { BarList, Note, ToneList, type BarRow } from "./kpiParts";
import { moneyFormatter } from "./format";
import { ChartCard, Section, SectionError } from "./ui";

// Anuncios, below the account totals: each ad with its video funnel and what
// to do about it, then who the ads reach and where they work best.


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
      type Row = { c: (typeof list)[number]; advice: (typeof entries)[number]["advice"] };
      const rows: Row[] = list.map((c, i) => ({ c, advice: entries[i].advice }));
      const freqLevel = (f: number | null): Level | null => (f == null ? null : f <= THRESHOLDS.frequency.watch ? "good" : f <= THRESHOLDS.frequency.tired ? "ok" : "weak");

      // The numbers of a group of ads (everything, or one campaign), read the way the account is read.
      const groupNumbers = (group: Row[]) => {
        const nums = group.map((r) => r.c.numbers);
        const kpis = accountCreativeKpis(nums);
        const funnel = accountVideoFunnel(nums);
        const spend = nums.reduce((a, n) => a + n.spend, 0);
        const conversations = nums.reduce((a, n) => a + n.conversations, 0);
        const imp = nums.reduce((a, n) => a + n.impressions, 0);
        const freq = imp > 0 ? nums.reduce((a, n) => a + (n.frequency ?? 0) * n.impressions, 0) / imp : null;
        const watched = nums.filter((n) => n.video?.avgWatchSeconds != null && (n.video?.views3s ?? 0) > 0);
        const watchBase = watched.reduce((a, n) => a + (n.video?.views3s ?? 0), 0);
        const avgWatch = watchBase > 0 ? watched.reduce((a, n) => a + (n.video?.avgWatchSeconds ?? 0) * (n.video?.views3s ?? 0), 0) / watchBase : null;
        const scored = group.filter((r) => r.advice.score != null);
        const scoredSpend = scored.reduce((a, r) => a + r.c.numbers.spend, 0);
        const score = scoredSpend > 0 ? Math.round(scored.reduce((a, r) => a + (r.advice.score ?? 0) * r.c.numbers.spend, 0) / scoredSpend) : null;
        return {
          spend,
          conversations,
          hook: kpis.hook,
          hold: kpis.hold,
          ctr: kpis.ctr,
          cost: conversations > 0 ? spend / conversations : null,
          frequency: freq,
          avgWatch,
          score,
          retention: funnel.steps,
          videoCount: funnel.videos,
          watchers: funnel.videos > 0 ? nums.filter((n) => n.video && (n.video.views3s ?? 0) >= MIN_VIDEO_VIEWS).reduce((a, n) => a + (n.video?.views3s ?? 0), 0) : null,
          hookLevel: kpis.hook == null ? null : levelOf(kpis.hook, THRESHOLDS.hook),
          holdLevel: kpis.hold == null ? null : levelOf(kpis.hold, THRESHOLDS.hold),
          ctrLevel: kpis.ctr == null ? null : levelOf(kpis.ctr, THRESHOLDS.ctr),
        };
      };
      const top = (items: { label: string; value: number }[]) => {
        const sorted = [...items].sort((a, b) => b.value - a.value);
        const head = sorted.slice(0, 4);
        const rest = sorted.slice(4).reduce((a, s) => a + s.value, 0);
        return rest > 0 ? [...head, { label: "Otros", value: rest }] : head;
      };

      const campaigns = [...new Set(list.map((c) => c.campaignName))];
      const campaignSpend = (name: string) => rows.filter((r) => r.c.campaignName === name).reduce((a, r) => a + r.c.numbers.spend, 0);
      const groupCard = (id: string, kind: "all" | "campaign", name: string, subtitle: string, group: Row[], splitTitle: string, split: { label: string; value: number }[]): CreativeCard => {
        const g = groupNumbers(group);
        const score = g.score;
        return {
          id,
          kind,
          name,
          subtitle,
          status: null,
          thumbnail: group.find((r) => r.c.thumbnail)?.c.thumbnail ?? null,
          isVideo: g.videoCount > 0,
          adCount: group.length,
          videoCount: g.videoCount,
          spend: g.spend,
          share: totalSpend > 0 ? g.spend / totalSpend : 0,
          verdict: null,
          verdictLabel: null,
          score,
          scoreLabel: score == null ? null : scoreLabel(score),
          hook: g.hook,
          hookLevel: g.hookLevel,
          hold: g.hold,
          holdLevel: g.holdLevel,
          ctr: g.ctr,
          ctrLevel: g.ctrLevel,
          cost: g.cost,
          costLevel: null,
          conversations: g.conversations,
          frequency: g.frequency,
          frequencyLevel: freqLevel(g.frequency),
          avgWatchSeconds: g.avgWatch,
          retention: g.retention,
          watchers: g.watchers,
          rankings: null,
          splitTitle,
          split,
        };
      };

      const adCards: CreativeCard[] = rows.map(({ c, advice }) => {
        const hook = hookRate(c.numbers);
        const hold = holdRate(c.numbers);
        const factor = (key: string) => advice.factors.find((f) => f.key === key)?.level ?? null;
        return {
          id: c.id,
          kind: "ad",
          name: c.name,
          subtitle: c.campaignName,
          status: c.status,
          thumbnail: c.thumbnail,
          isVideo: c.isVideo,
          adCount: 1,
          videoCount: c.isVideo ? 1 : 0,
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
          ctr: linkClickRate(c.numbers),
          ctrLevel: factor("ctr"),
          cost: costPerConversation(c.numbers),
          costLevel: factor("cost"),
          conversations: c.numbers.conversations,
          frequency: c.numbers.frequency,
          frequencyLevel: factor("frequency"),
          avgWatchSeconds: c.numbers.video?.avgWatchSeconds ?? null,
          retention: retentionSteps(c.numbers.video),
          watchers: c.numbers.video?.views3s ?? null,
          rankings: c.rankings,
          splitTitle: "Parte de la inversión",
          split: [
            { label: "Este anuncio", value: c.numbers.spend },
            { label: "Los demás", value: Math.max(0, totalSpend - c.numbers.spend) },
          ],
        };
      });
      const campaignCards = [...campaigns]
        .sort((a, b) => campaignSpend(b) - campaignSpend(a))
        .map((name) => {
          const group = rows.filter((r) => r.c.campaignName === name);
          return groupCard(`campaign:${name}`, "campaign", name, `${group.length} ${group.length === 1 ? "anuncio" : "anuncios"}`, group, "Inversión por anuncio", top(group.map((r) => ({ label: r.c.name, value: r.c.numbers.spend }))));
        });
      const scopes: CreativeCard[] = [
        groupCard("all", "all", "Todos tus anuncios", `${list.length} ${list.length === 1 ? "anuncio" : "anuncios"} · ${campaigns.length} ${campaigns.length === 1 ? "campaña" : "campañas"}`, rows, "Inversión por campaña", top(campaigns.map((n) => ({ label: n, value: campaignSpend(n) })))),
        ...campaignCards,
        ...adCards,
      ];

      creativesBlock = (
        <>
          <CreativeExplorer scopes={scopes} currency={currency} />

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
        <Section title="Tus anuncios, uno por uno" subtitle={`${rangeLabel(range)} · todo junto, por campaña o por anuncio`}>
          {creativesBlock}
        </Section>
      )}

      {hasWho && (
        <Section title="¿A quién le llegan tus anuncios y dónde funcionan?" subtitle="Quiénes los ven, cuánto cuesta cada conversación con cada grupo y en qué lugar de Facebook e Instagram rinden mejor.">
          {(() => {
            const age = audience && audience.age.length > 0 ? <SegmentCard title="Por edad" subtitle="Cuánto invertiste en cada rango y qué te costó cada conversación." segments={audience.age} money={m} what="El grupo de edad" /> : null;
            const gender = audience && audience.gender.length > 0 ? <SegmentCard title="Por género" subtitle="Quién ve tus anuncios y quién te escribe." segments={audience.gender} money={m} what="El grupo" /> : null;
            const place = placements && placements.length > 0 ? <SegmentCard title="Por lugar donde se mostró" subtitle="Reels, Historias, Feed… cada lugar rinde distinto. Pasa presupuesto al que mejor funciona." segments={placements} money={m} what="El lugar" /> : null;
            // Edad y género van apilados a la izquierda y el lugar (la lista más larga) ocupa toda la columna derecha: así no queda un hueco en blanco.
            if (place && (age || gender)) {
              return (
                <div className="grid gap-4 lg:grid-cols-2 [&>:last-child:nth-child(odd)]:lg:col-span-2">
                  <div className="space-y-4">
                    {age}
                    {gender}
                  </div>
                  {place}
                </div>
              );
            }
            return (
              <div className={place ? "grid gap-4" : "grid gap-4 lg:grid-cols-2 [&>:last-child:nth-child(odd)]:lg:col-span-2"}>
                {age}
                {gender}
                {place}
              </div>
            );
          })()}
          {section.audience && !section.audience.ok && <SectionError error={section.audience.error} />}
          <Note>Meta agrupa estas cifras por persona que vio el anuncio, no por cliente. Con pocas conversaciones las diferencias entre grupos pueden ser casualidad: decide con calma cuando cada grupo tenga al menos 3 conversaciones.</Note>
        </Section>
      )}
    </>
  );
}
