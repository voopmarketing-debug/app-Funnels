"use client";

import { useMemo, useState } from "react";
import type { CampaignOutcome, CampaignTip, CampaignVerdict } from "@/lib/adsAdvice";
import { moneyFormatter, shortDate } from "./format";
import { Pager, downloadCsv, toolbarButton, toolbarInput, usePaged } from "./tables";

// Every campaign on one line a business owner can read in five seconds: is it
// worth it (the verdict), what did it cost and what came back. The technical
// numbers and the advice wait when the row is opened.

export type CampaignCard = {
  id: string;
  name: string;
  status: string | null;
  objective: string;
  spend: number;
  /** Share of the spend of every campaign listed, 0-1. */
  share: number;
  outcome: CampaignOutcome;
  verdict: CampaignVerdict;
  verdictLabel: string;
  tips: CampaignTip[];
  linkCtr: number | null;
  cpc: number | null;
  cpm: number | null;
  frequency: number | null;
  reach: number;
  impressions: number;
  roas: number | null;
  updatedAt: string | null;
};

const VERDICT_STYLE: Record<CampaignVerdict, { bg: string; fg: string; dot: string }> = {
  escalar: { bg: "rgba(181,255,43,0.16)", fg: "var(--status-good)", dot: "#b5ff2b" },
  mantener: { bg: "rgba(12,163,12,0.08)", fg: "var(--status-good)", dot: "#b5ff2b" },
  optimizar: { bg: "rgba(228,231,224,0.16)", fg: "var(--status-warn)", dot: "#e4e7e0" },
  pausar: { bg: "rgba(255,107,74,0.18)", fg: "var(--status-bad)", dot: "#ff6b4a" },
  poco_dato: { bg: "rgba(138,138,134,0.14)", fg: "var(--ink-muted)", dot: "#8a8a86" },
};
const TIP_DOT = { good: "#b5ff2b", warn: "#e4e7e0", bad: "#ff6b4a" };
const VERDICT_ORDER: CampaignVerdict[] = ["pausar", "optimizar", "escalar", "mantener", "poco_dato"];

const STATUS: Record<string, { label: string; on: boolean }> = {
  ACTIVE: { label: "Encendida", on: true },
  PAUSED: { label: "Apagada", on: false },
  CAMPAIGN_PAUSED: { label: "Apagada", on: false },
  ADSET_PAUSED: { label: "Apagada", on: false },
  ARCHIVED: { label: "Archivada", on: false },
  DELETED: { label: "Eliminada", on: false },
  IN_PROCESS: { label: "En revisión", on: false },
  WITH_ISSUES: { label: "Con problemas", on: false },
};

const FILTERS = [
  { key: "all", label: "Todas" },
  { key: "fix", label: "Revisar" },
  { key: "good", label: "Van bien" },
  { key: "on", label: "Encendidas" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

const SORTS = [
  { key: "attention", label: "Primero las que necesitan atención" },
  { key: "spend", label: "Más inversión primero" },
  { key: "cheap", label: "Más baratas primero" },
  { key: "recent", label: "Editadas hace poco" },
] as const;
type Sort = (typeof SORTS)[number]["key"];

const matches = (c: CampaignCard, f: Filter) =>
  f === "all" ||
  (f === "fix" && (c.verdict === "pausar" || c.verdict === "optimizar")) ||
  (f === "good" && (c.verdict === "escalar" || c.verdict === "mantener")) ||
  (f === "on" && c.status === "ACTIVE");

const n0 = (n: number | null) => (n == null ? "—" : Math.round(n).toLocaleString("es-CO"));
const dec = (n: number | null, digits = 1) => (n == null ? "—" : n.toFixed(digits).replace(".", ","));

const GRID = "grid grid-cols-3 items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.2fr)_1rem]";

/** One campaign on one line: the numbers that matter. The rest opens under it. */
function Row({ c, money }: { c: CampaignCard; money: (n: number | null | undefined) => string }) {
  const [open, setOpen] = useState(false);
  const style = VERDICT_STYLE[c.verdict];
  const status = c.status ? STATUS[c.status] : null;
  const got = c.outcome.count;
  const pct = Math.round(c.share * 100);
  const details: [string, string][] = [
    ["Clics por cada 100 que lo vieron", c.linkCtr == null ? "—" : `${dec(c.linkCtr, 2)}%`],
    ["Cada clic al enlace", money(c.cpc)],
    ["Costo por 1.000 impresiones", money(c.cpm)],
    ["Frecuencia", dec(c.frequency)],
    ["Personas alcanzadas", n0(c.reach)],
    ["Impresiones", n0(c.impressions)],
    ...(c.roas != null ? ([["Ventas por cada $1", `${dec(c.roas)}x`]] as [string, string][]) : []),
    ...(c.updatedAt ? ([["Última edición", shortDate(c.updatedAt)]] as [string, string][]) : []),
  ];
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${GRID} w-full px-4 py-2.5 text-left transition hover:bg-surface-2/50`}>
        <span className="col-span-3 min-w-0 md:col-span-1">
          <span className="block truncate text-sm font-semibold text-ink" title={c.name}>
            {c.name}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: style.bg, color: style.fg }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.dot }} />
              {c.verdictLabel}
            </span>
            {status && (
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: status.on ? "#b5ff2b" : "#8a8a86" }} />
                {status.label}
              </span>
            )}
          </span>
        </span>
        <span className="min-w-0 text-sm font-bold tabular-nums text-ink">
          <span className="block text-[11px] font-normal text-ink-muted md:hidden">Invertiste</span>
          {money(c.spend)}
        </span>
        <span className="min-w-0 text-sm font-bold tabular-nums text-ink">
          <span className="block text-[11px] font-normal text-ink-muted md:hidden">Conseguiste</span>
          {got == null ? "—" : n0(got)}
          {got != null && <span className="ml-1 hidden text-xs font-normal text-ink-muted lg:inline">{got === 1 ? c.outcome.singular : c.outcome.plural}</span>}
        </span>
        <span className="min-w-0 text-sm font-bold tabular-nums text-ink">
          <span className="block text-[11px] font-normal text-ink-muted md:hidden">Cada uno</span>
          {c.outcome.cost == null ? "—" : money(c.outcome.cost)}
        </span>
        <span className="col-span-3 flex items-center gap-2 md:col-span-1" aria-label={`${pct}% de la inversión`}>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(2, pct)}%`, background: "var(--series-fb)" }} />
          </span>
          <span className="w-9 flex-none text-right text-xs tabular-nums text-ink-muted">{pct}%</span>
        </span>
        <span className="hidden text-ink-muted transition md:block" style={{ transform: open ? "rotate(180deg)" : undefined }} aria-hidden="true">
          ⌄
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-border bg-surface-2/30 px-4 py-3">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-8">
            {details.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="truncate text-[11px] text-ink-muted" title={label}>
                  {label}
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {c.tips.length > 0 && (
            <ul className="space-y-1.5 border-t border-border pt-2.5">
              {c.tips.map((t, i) => (
                <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink-muted">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full" style={{ background: TIP_DOT[t.tone] }} />
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export function CampaignList({ campaigns, currency }: { campaigns: CampaignCard[]; currency: string }) {
  const money = moneyFormatter(currency);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("attention");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = campaigns.filter((c) => matches(c, filter) && (!q || c.name.toLowerCase().includes(q)));
    const cost = (c: CampaignCard) => c.outcome.cost ?? Number.POSITIVE_INFINITY;
    return list.sort((a, b) =>
      sort === "spend"
        ? b.spend - a.spend
        : sort === "cheap"
          ? cost(a) - cost(b) || b.spend - a.spend
          : sort === "recent"
            ? (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")
            : VERDICT_ORDER.indexOf(a.verdict) - VERDICT_ORDER.indexOf(b.verdict) || b.spend - a.spend,
    );
  }, [campaigns, filter, sort, query]);
  const { page, pages, visible, setPage, size } = usePaged(rows, `${filter}|${sort}|${query}`, 10);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Mostrar" className="fl-seg">
          {FILTERS.map((f) => {
            const count = campaigns.filter((c) => matches(c, f.key)).length;
            return (
              <button key={f.key} type="button" role="radio" aria-checked={filter === f.key} onClick={() => setFilter(f.key)} className="fl-seg-item">
                {f.label}
                <span className="text-xs font-normal text-ink-muted tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
        <select
          id="campaigns-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          aria-label="Ordenar campañas"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-ink"
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        {campaigns.length > 4 && (
          <input id="campaigns-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar campaña" className={toolbarInput} />
        )}
        <button
          type="button"
          className={`${toolbarButton} sm:ml-auto`}
          onClick={() =>
            downloadCsv("campanas.csv", [
              ["Campaña", "Estado", "Objetivo", `Inversión (${currency})`, "Qué consiguió", "Cantidad", "Costo de cada uno", "Recomendación", "Personas alcanzadas", "Impresiones", "CTR enlace %", "CPC", "CPM", "Frecuencia", "ROAS"],
              ...rows.map((c) => [
                c.name,
                (c.status && STATUS[c.status]?.label) ?? c.status,
                c.objective,
                c.spend.toFixed(2),
                c.outcome.plural,
                c.outcome.count,
                c.outcome.cost?.toFixed(2) ?? null,
                c.verdictLabel,
                c.reach,
                c.impressions,
                c.linkCtr?.toFixed(2) ?? null,
                c.cpc?.toFixed(2) ?? null,
                c.cpm?.toFixed(2) ?? null,
                c.frequency?.toFixed(2) ?? null,
                c.roas?.toFixed(2) ?? null,
              ]),
            ])
          }
        >
          Descargar Excel (CSV)
        </button>
      </div>

      {visible.length > 0 ? (
        <div className="fl-card overflow-hidden p-0">
          <div className={`${GRID} hidden border-b border-border bg-surface-2/60 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-ink-muted md:grid`}>
            <span>Campaña</span>
            <span>Invertiste</span>
            <span>Conseguiste</span>
            <span>Cada uno</span>
            <span>% de la inversión</span>
            <span />
          </div>
          <ul className="divide-y divide-border">
            {visible.map((c) => (
              <Row key={c.id} c={c} money={money} />
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-ink-muted">
          {campaigns.length === 0
            ? "Ninguna campaña tuvo gasto en estas fechas. Para ver campañas anteriores, cambia las fechas de los anuncios (por ejemplo, Últimos 12 meses)."
            : "Ninguna campaña coincide con este filtro."}
        </p>
      )}
      <Pager page={page} pages={pages} total={rows.length} noun="campañas" onPage={setPage} size={size} />
    </div>
  );
}
