"use client";

import { useState } from "react";
import type { CreativeVerdict, Level, RetentionStep } from "@/lib/contentKpis";
import type { AdRankings, RankingLevel } from "@/lib/adCreatives";
import { CostIcon, CursorClickIcon, WhatsAppSmallIcon } from "../analytics/StatIcons";
import { Card, ColumnChart, Donut, KpiTile, Legend, SummaryList } from "./DashboardParts";
import { EyeIcon, GridIcon, PercentIcon, RepeatIcon, TargetIcon } from "./icons";
import { moneyFormatter } from "./format";
import { LevelPill } from "./kpiParts";

// The ads' numbers and charts for one scope at a time: everything together,
// one campaign or one ad. Same numbers and charts in each, no paragraphs.

export type SplitSlice = { label: string; value: number };

export type CreativeCard = {
  id: string;
  kind: "all" | "campaign" | "ad";
  name: string;
  subtitle: string;
  status: string | null;
  thumbnail: string | null;
  isVideo: boolean;
  adCount: number;
  videoCount: number;
  spend: number;
  share: number;
  verdict: CreativeVerdict | null;
  verdictLabel: string | null;
  score: number | null;
  scoreLabel: string | null;
  hook: number | null;
  hookLevel: Level | null;
  hold: number | null;
  holdLevel: Level | null;
  ctr: number | null;
  ctrLevel: Level | null;
  cost: number | null;
  costLevel: Level | null;
  conversations: number;
  frequency: number | null;
  frequencyLevel: Level | null;
  avgWatchSeconds: number | null;
  retention: RetentionStep[];
  /** People who watched at least 3 seconds. */
  watchers: number | null;
  rankings: AdRankings | null;
  splitTitle: string;
  split: SplitSlice[];
};

const VERDICT_STYLE: Record<CreativeVerdict, { bg: string; fg: string; dot: string }> = {
  escalar: { bg: "rgba(181,255,43,0.16)", fg: "var(--status-good)", dot: "var(--punto-bien)" },
  mantener: { bg: "rgba(12,163,12,0.08)", fg: "var(--status-good)", dot: "var(--punto-bien)" },
  optimizar: { bg: "rgba(228,231,224,0.16)", fg: "var(--status-warn)", dot: "var(--punto-medio)" },
  reemplazar: { bg: "rgba(255,107,74,0.18)", fg: "var(--status-bad)", dot: "var(--punto-mal)" },
  poco_dato: { bg: "rgba(138,138,134,0.14)", fg: "var(--ink-muted)", dot: "#8a8a86" },
};

const RANKING_LEVEL: Record<RankingLevel, Level> = { above: "good", average: "ok", below: "weak" };
const RANKING_NAMES: { key: keyof AdRankings; label: string }[] = [
  { key: "quality", label: "Calidad" },
  { key: "engagement", label: "Interacción" },
  { key: "conversion", label: "Conversión" },
];

const STATUS: Record<string, { label: string; on: boolean }> = {
  ACTIVE: { label: "Encendido", on: true },
  PAUSED: { label: "Apagado", on: false },
  CAMPAIGN_PAUSED: { label: "Apagado", on: false },
  ADSET_PAUSED: { label: "Apagado", on: false },
  ARCHIVED: { label: "Archivado", on: false },
  DELETED: { label: "Eliminado", on: false },
  IN_PROCESS: { label: "En revisión", on: false },
  WITH_ISSUES: { label: "Con problemas", on: false },
};

const SPLIT_COLORS = ["var(--series-fb)", "var(--series-ig)", "#8f978c", "#c6ccc0", "#8b95a5"];

const dec = (n: number | null, digits = 1) => (n == null ? "—" : n.toFixed(digits).replace(".", ","));
const pctText = (n: number | null) => (n == null ? "—" : `${n < 10 ? dec(n, 1) : Math.round(n)}%`);

const people = (n: number) => `${Math.round(n).toLocaleString("es-CO")} ${Math.round(n) === 1 ? "persona" : "personas"}`;

function Thumb({ c, size }: { c: CreativeCard; size: string }) {
  if (c.thumbnail) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={c.thumbnail} alt="" className={`${size} flex-none rounded-lg object-cover`} loading="lazy" />;
  }
  return (
    <span className={`${size} flex flex-none items-center justify-center rounded-lg bg-surface-2 text-ink-faint [&_svg]:h-4 [&_svg]:w-4`}>
      {c.kind === "ad" ? <span className="text-[10px]">{c.isVideo ? "Video" : "Anuncio"}</span> : <GridIcon />}
    </span>
  );
}

type Mode = "all" | "campaign" | "ad";
const MODES: { key: Mode; label: string }[] = [
  { key: "all", label: "General" },
  { key: "campaign", label: "Por campaña" },
  { key: "ad", label: "Por anuncio" },
];

export function CreativeExplorer({ scopes, currency }: { scopes: CreativeCard[]; currency: string }) {
  const money = moneyFormatter(currency);
  const hasCampaigns = scopes.some((s) => s.kind === "campaign");
  const [mode, setMode] = useState<Mode>("all");
  const [picked, setPicked] = useState<Record<Mode, string>>({ all: "", campaign: "", ad: "" });
  const options = scopes.filter((s) => s.kind === mode);
  const c = options.find((s) => s.id === picked[mode]) ?? options[0];
  if (!c) return null;

  const status = c.status ? (STATUS[c.status] ?? { label: c.status, on: false }) : null;
  const verdict = c.verdict ? VERDICT_STYLE[c.verdict] : null;
  const pill = (level: Level | null) => (level ? <LevelPill level={level} /> : undefined);
  const rankings = c.rankings ? RANKING_NAMES.map((r) => ({ label: r.label, value: c.rankings![r.key] })).filter((r) => r.value) : [];
  const hasVideo = c.videoCount > 0 || c.isVideo;
  const share = Math.round(c.share * 100);
  const splitTotal = c.split.reduce((a, s) => a + s.value, 0);
  const slices = c.split.map((s, i) => ({ label: s.label, value: s.value, color: SPLIT_COLORS[Math.min(i, SPLIT_COLORS.length - 1)] }));

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Qué quieres ver" className="fl-seg">
        {MODES.filter((m) => m.key !== "campaign" || hasCampaigns).map((m) => (
          <button key={m.key} type="button" role="radio" aria-checked={m.key === mode} onClick={() => setMode(m.key)} className="fl-seg-item">
            {m.label}
          </button>
        ))}
      </div>

      {mode !== "all" && (
        <div role="radiogroup" aria-label={mode === "ad" ? "Elige un anuncio" : "Elige una campaña"} className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
          {options.map((x) => {
            const on = x.id === c.id;
            return (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked((p) => ({ ...p, [mode]: x.id }))}
                className={`flex w-48 flex-none snap-start items-center gap-2.5 rounded-xl border p-2 text-left transition ${on ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-border-strong"}`}
              >
                <Thumb c={x} size="h-10 w-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-ink">{x.name}</span>
                  <span className="block text-[11px] tabular-nums text-ink-muted">{money(x.spend)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {mode !== "all" && <Thumb c={c} size="h-14 w-14" />}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-ink">{c.name}</h3>
          <p className="truncate text-xs text-ink-muted">{c.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {verdict && c.verdictLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold" style={{ background: verdict.bg, color: verdict.fg }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: verdict.dot }} />
              {c.verdictLabel}
            </span>
          )}
          {status && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: status.on ? "var(--punto-bien)" : "#8a8a86" }} />
              {status.label}
            </span>
          )}
          {c.kind === "ad" && <span className="rounded-full border border-border px-2.5 py-1 text-ink-muted">{c.isVideo ? "Video" : "Imagen"}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <KpiTile label="Invertiste" value={money(c.spend)} tone="amber" icon={<CostIcon />} footer={<span className="text-ink-muted">{c.kind === "all" ? `${c.adCount} anuncios` : `${share}% del total`}</span>} />
        <KpiTile label="Conversaciones" value={String(c.conversations)} tone="fb" icon={<WhatsAppSmallIcon />} footer={<span className="text-ink-muted">que te escribieron</span>} />
        <KpiTile label="Cada conversación" value={c.conversations > 0 ? money(c.cost) : "—"} tone="ig" icon={<TargetIcon />} footer={pill(c.costLevel)} />
        <KpiTile label="Clics al enlace" value={c.ctr == null ? "—" : `${dec(c.ctr, 2)}%`} tone="accent" icon={<CursorClickIcon />} footer={pill(c.ctrLevel)} />
      </div>

      {hasVideo && (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <KpiTile label="Gancho · 3 seg" value={pctText(c.hook)} tone="fb" icon={<EyeIcon />} footer={pill(c.hookLevel)} hint="De cada 100 que ven el video, cuántos se detienen 3 segundos. Referencia: 30% o más." />
          {(["25%", "50%", "100%"] as const).map((label, i) => {
            const step = c.retention.find((s) => s.label === label);
            return (
              <KpiTile
                key={label}
                label={`Llegaron al ${label}`}
                value={pctText(step?.pct ?? null)}
                tone={(["ig", "amber", "violet"] as const)[i]}
                icon={<PercentIcon />}
                footer={<span className="text-ink-muted">de los que pasaron los 3 seg</span>}
                hint={`De los que pasaron los 3 segundos, cuántos vieron el ${label} del video`}
              />
            );
          })}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {hasVideo && (
          <Card title="Embudo del video">
            {c.retention.length > 0 ? (
              <ColumnChart color="var(--series-fb)" columns={[
                  { key: "3s", label: "3 seg", value: 100, text: "100%", hint: c.watchers == null ? undefined : `${people(c.watchers)} pasaron los 3 seg` },
                  ...c.retention.map((s) => ({ key: s.label, label: s.label, value: s.pct, text: pctText(s.pct), hint: `${people(s.people)} vieron el ${s.label}` })),
                ]} />
            ) : (
              <p className="text-sm text-ink-muted">Todavía hay pocas vistas de video</p>
            )}
          </Card>
        )}
        <Card title="Resumen">
          <SummaryList
            rows={[
              ...(hasVideo ? [{ label: "Retención (hasta el final)", value: pctText(c.hold), tone: "violet" as const, icon: <PercentIcon />, change: pill(c.holdLevel) }] : []),
              { label: "Frecuencia", value: dec(c.frequency, 1), tone: "amber", icon: <RepeatIcon />, change: pill(c.frequencyLevel) },
              ...(hasVideo && c.avgWatchSeconds != null ? [{ label: "Tiempo visto", value: `${dec(c.avgWatchSeconds)} s`, tone: "ig" as const, icon: <EyeIcon />, change: <span className="text-ink-muted">en promedio</span> }] : []),
              ...(c.kind !== "ad" ? [{ label: "Videos con datos", value: String(c.videoCount), tone: "fb" as const, icon: <EyeIcon />, change: null }] : []),
              ...rankings.map((r) => ({ label: `Meta · ${r.label}`, value: "", tone: "accent" as const, icon: <TargetIcon />, change: <LevelPill level={RANKING_LEVEL[r.value as RankingLevel]} /> })),
            ]}
          />
        </Card>
        {splitTotal > 0 && (
          <Card title={c.splitTitle}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Donut slices={slices} center={c.kind === "all" ? String(c.split.length) : `${share}%`} sub={c.kind === "all" ? "campañas" : "del total"} />
              <Legend rows={slices.map((s) => ({ label: s.label, value: `${Math.round((s.value / splitTotal) * 100)}%`, color: s.color }))} />
            </div>
          </Card>
        )}
        {c.score != null && (
          <Card title="Nota">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Donut slices={[{ label: "Nota", value: c.score, color: "var(--accent)" }, { label: "Falta", value: 100 - c.score, color: "var(--surface-2)" }]} center={String(c.score)} sub="de 100" />
              <p className="text-sm font-semibold text-ink">{c.scoreLabel}</p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
