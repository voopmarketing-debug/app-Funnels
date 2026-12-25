"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import type { CampaignOutcome, CampaignTip, CampaignVerdict } from "@/lib/adsAdvice";
import { moneyFormatter, shortDate } from "./format";
import { Pager, downloadCsv, usePaged } from "./tables";

// Every campaign on one line a business owner can read in five seconds: is it worth it, what did it cost, what came
// back and what to do. The technical numbers and the advice wait when the row is opened.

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

const VERDICT: Record<CampaignVerdict, { tone: "lima" | "gris" | "coral" | undefined; text: string }> = {
  escalar: { tone: "lima", text: "Va muy bien" },
  mantener: { tone: "lima", text: "Va bien" },
  optimizar: { tone: "gris", text: "Puede rendir más" },
  pausar: { tone: "coral", text: "No está rindiendo" },
  poco_dato: { tone: undefined, text: "Faltan datos" },
};
const TIP_DOT = { good: "var(--punto-bien)", warn: "var(--punto-medio)", bad: "var(--punto-mal)" };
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

/** Where the owner changes the campaign: this platform only reads the ads. */
const inMeta = (accountId: string, campaignId: string) =>
  `https://www.facebook.com/adsmanager/manage/campaigns?act=${accountId.replace(/^act_/, "")}&selected_campaign_ids=${campaignId}`;

/** One campaign: how it is going, what it cost, what it brought and what to do. The technical numbers open under it. */
function Row({ c, money, accountId }: { c: CampaignCard; money: (n: number | null | undefined) => string; accountId: string }) {
  const [open, setOpen] = useState(false);
  const verdict = VERDICT[c.verdict];
  const status = c.status ? STATUS[c.status] : null;
  const running = !status || status.on;
  const got = c.outcome.count;
  const pct = Math.round(c.share * 100);
  const details: [string, string][] = [
    ["Parte de tu inversión", `${pct}%`],
    ["Clics por cada 100 que lo vieron", c.linkCtr == null ? "—" : `${dec(c.linkCtr, 2)}%`],
    ["Cada clic al enlace", money(c.cpc)],
    ["Costo por 1.000 impresiones", money(c.cpm)],
    ["Frecuencia", dec(c.frequency)],
    ["Personas alcanzadas", n0(c.reach)],
    ["Impresiones", n0(c.impressions)],
    ...(c.roas != null ? ([["Ventas por cada $1", `${dec(c.roas)}x`]] as [string, string][]) : []),
    ...(c.updatedAt ? ([["Última edición", shortDate(c.updatedAt)]] as [string, string][]) : []),
  ];
  const plural = c.outcome.plural.charAt(0).toUpperCase() + c.outcome.plural.slice(1);
  return (
    <li className="pn-card rd-campana" data-tono={running ? verdict.tone : undefined}>
      <button type="button" className="rd-campana-t" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <b title={c.name}>{c.name}</b>
        <span>{running ? verdict.text : status?.label}</span>
      </button>
      <dl>
        <div>
          <dd>{money(c.spend)}</dd>
          <dt>Invertiste</dt>
        </div>
        <div>
          <dd>{got == null ? "—" : n0(got)}</dd>
          <dt>{got == null ? "Conseguiste" : plural}</dt>
        </div>
        <div>
          <dd>{c.outcome.cost == null ? "—" : money(c.outcome.cost)}</dd>
          <dt>Cada una</dt>
        </div>
      </dl>
      <div className="rd-campana-b">
        {running && c.verdict === "pausar" && (
          <a href={inMeta(accountId, c.id)} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima" title="Se abre en Meta: desde aquí solo leemos tus anuncios">
            Páusala
          </a>
        )}
        {running && c.verdict === "escalar" && (
          <a href={inMeta(accountId, c.id)} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima" title="Se abre en Meta: desde aquí solo leemos tus anuncios">
            Súbele presupuesto
          </a>
        )}
        <button type="button" className="pn-btn" onClick={() => setOpen((o) => !o)}>
          {open ? "Cerrar" : running && c.verdict === "optimizar" ? "Qué cambiarle" : "Ver detalle"}
        </button>
      </div>
      {open && (
        <div className="rd-campana-d">
          {c.tips.length > 0 && (
            <ul className="grid gap-2">
              {c.tips.map((t, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="mt-2 h-2 w-2 flex-none rounded-full" style={{ background: TIP_DOT[t.tone] }} />
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          )}
          <dl>
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <a href={inMeta(accountId, c.id)} target="_blank" rel="noopener noreferrer" className="pn-btn justify-self-start">
            Abrir en Meta
          </a>
        </div>
      )}
    </li>
  );
}

export function CampaignList({ campaigns, currency, accountId }: { campaigns: CampaignCard[]; currency: string; accountId: string }) {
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
    <section className="grid min-w-0 gap-2.5" aria-label="Tus campañas">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Mostrar" className="fl-seg rd-desliza">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" role="radio" aria-checked={filter === f.key} onClick={() => setFilter(f.key)} className="fl-seg-item">
              {f.label} {campaigns.filter((c) => matches(c, f.key)).length}
            </button>
          ))}
        </div>
        {campaigns.length > 4 && (
          <label className="pn-busca">
            <Icon name="search" size={16} />
            <input id="campaigns-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar campaña" aria-label="Buscar campaña" />
          </label>
        )}
        <select id="campaigns-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar campañas" className="rd-orden sm:ml-auto">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="pn-btn"
          title="Descargar para Excel (CSV)"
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
          Descargar
        </button>
      </div>

      {visible.length > 0 ? (
        <ul className="grid gap-2.5">
          {visible.map((c) => (
            <Row key={c.id} c={c} money={money} accountId={accountId} />
          ))}
        </ul>
      ) : (
        <p className="pn-card text-center text-ink-muted">
          {campaigns.length === 0
            ? "Ninguna campaña tuvo gasto en estas fechas. Para ver campañas anteriores, cambia las fechas de los anuncios (por ejemplo, Últimos 12 meses)."
            : "Ninguna campaña coincide con este filtro."}
        </p>
      )}
      <Pager page={page} pages={pages} total={rows.length} noun="campañas" onPage={setPage} size={size} />
    </section>
  );
}
