import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAgencyAdmin } from "@/lib/authz";
import { FIXED_COSTS_USD, getProfitabilityReport, parseMonth, type AccountRow, type CostBreakdown } from "@/lib/profitability";
import { PageHead } from "../PageHead";
import { ModelSelect, PriceCell } from "./ProfitControls";
import "./rentabilidad.css";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdRound = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function money(n: number): string {
  return Math.abs(n) >= 1000 ? usdRound.format(n) : usd.format(n);
}

/** Money that goes out, with its minus sign. */
function minus(n: number): string {
  return n > 0 ? `−${money(n)}` : money(0);
}

function pct(n: number | null): string {
  return n === null ? "—" : `${Math.round(n * 100)}%`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const label = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function lastMonths(now: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

// Healthy ≥ 50% (the target we price packs at), watch 30–50%, losing < 30%.
function marginTone(margin: number | null): "coral" | "gris" | undefined {
  if (margin === null || margin < 0.3) return "coral";
  return margin < 0.5 ? "gris" : undefined;
}

const BREAKDOWN_LABELS: { key: keyof CostBreakdown; label: string }[] = [
  { key: "replies", label: "Respuestas de WhatsApp" },
  { key: "voice", label: "Notas de voz" },
  { key: "websites", label: "Sitios web" },
  { key: "diagnosis", label: "Diagnósticos" },
  { key: "assistant", label: "Asistente" },
  { key: "images", label: "Imágenes" },
  { key: "automations", label: "Pasos con IA en los flujos" },
];

/** Where the AI money went, biggest first; what cost nothing is left out. */
function CostList({ breakdown, total }: { breakdown: CostBreakdown; total: number }) {
  return (
    <ul className="rt-lista">
      {BREAKDOWN_LABELS.filter((b) => breakdown[b.key] > 0)
        .sort((x, y) => breakdown[y.key] - breakdown[x.key])
        .map((b) => (
          <li key={b.key}>
            <span>{b.label}</span>
            <b>{usd.format(breakdown[b.key])}</b>
            <span className="pn-barra">
              <i style={{ width: `${Math.max((breakdown[b.key] / total) * 100, 1.5)}%` }} />
            </span>
          </li>
        ))}
    </ul>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function Account({ a }: { a: AccountRow }) {
  // A client is known by the business; the agency's own row keeps its «(mi cuenta)».
  const own = a.name.includes("(mi cuenta)");
  const title = own ? a.name : a.lines.map((l) => l.name).join(", ") || a.name;
  const usagePct = a.contactLimit ? Math.round((a.contacts / a.contactLimit) * 100) : null;
  const spends = BREAKDOWN_LABELS.filter((b) => a.breakdown[b.key] > 0);
  return (
    <details className="rt-cuenta">
      <summary>
        <span className="rt-sigla" aria-hidden="true">
          {initials(title) || "?"}
        </span>
        <span className="min-w-0">
          <b className="block break-words">{title}</b>
          <small>
            Paga {money(a.revenue)}, gasta {money(a.aiCost + a.fees)}
          </small>
        </span>
        <span className="pn-barra" data-tono={marginTone(a.margin)}>
          <i style={{ width: `${Math.min(100, Math.max(0, (a.margin ?? 0) * 100))}%` }} />
        </span>
        <b className="rt-pct" title="De cada 100 dólares que paga, cuántos te quedan">
          {pct(a.margin)}
        </b>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="rt-detalle">
        <p className="break-words">
          {title !== a.name && `${a.name}, `}
          {a.email ?? "Sin dueño asignado, no cuenta como ingreso"}. Plan {a.planLabel}
          {!a.active && ", membresía vencida"}.
        </p>
        <dl>
          <div>
            <dt>Te queda</dt>
            <dd className={a.profit < 0 ? "text-error" : undefined}>{money(a.profit)}</dd>
          </div>
          <div>
            <dt>Paga</dt>
            <dd>{money(a.revenue)}</dd>
            {a.addonRevenue > 0 && <dd>{money(a.addonRevenue)} en paquetes</dd>}
          </div>
          <div>
            <dt>Gasta en IA</dt>
            <dd>{money(a.aiCost)}</dd>
            <dd>y {money(a.fees)} de comisiones</dd>
          </div>
          <div>
            <dt>Clientes atendidos</dt>
            <dd>
              {a.contacts.toLocaleString("es-CO")} de {a.contactLimit?.toLocaleString("es-CO") ?? "∞"}
            </dd>
            <dd>
              {usagePct !== null && `${usagePct}% de su cupo`}
              {usagePct !== null && a.costPerContact !== null && ", "}
              {a.costPerContact !== null && `${usd.format(a.costPerContact)} cada uno`}
            </dd>
          </div>
        </dl>
        {spends.length > 0 && <p>{spends.map((b) => `${b.label} ${usd.format(a.breakdown[b.key])}`).join(", ")}.</p>}
        {a.userId && (
          <div className="rt-linea">
            <div className="min-w-0">
              <p className="!text-ink">Lo que paga al mes</p>
              <p>Vacío usa el precio del plan. 0 es una cuenta tuya.</p>
            </div>
            <PriceCell userId={a.userId} customPrice={a.customPriceUsd} listPrice={a.listPriceUsd} />
          </div>
        )}
        {a.lines.map((line) => (
          <div key={line.businessId} className="rt-linea">
            <div className="min-w-0">
              <p className="truncate !text-ink">{line.name}</p>
              <p>
                {line.replies.toLocaleString("es-CO")} respuestas, {usd.format(line.replyCost)}
              </p>
            </div>
            <ModelSelect businessId={line.businessId} model={line.model} />
          </div>
        ))}
      </div>
    </details>
  );
}

export default async function RentabilidadPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const session = await auth();
  if (!session?.user?.id || !(await isAgencyAdmin(session.user.id))) notFound();
  const { mes } = await searchParams;
  const now = new Date();
  const report = await getProfitabilityReport(session.user.id, mes, now);
  const { totals } = report;
  const selected = parseMonth(mes, now).key;
  const projectedAi = report.isCurrentMonth ? totals.aiCost / report.monthProgress : null;
  const losing = report.accounts.filter((a) => a.margin !== null && a.margin < 0.3);

  const profit = money(totals.profit);
  const share = totals.margin === null ? null : Math.round(totals.margin * 100);

  return (
    <div className="pn-pagina">
      <PageHead title="Rentabilidad">
        <nav aria-label="Mes" className="fl-seg">
          {lastMonths(now, 6)
            .reverse()
            .map((key) => (
              <Link
                key={key}
                href={`/dashboard/rentabilidad?mes=${key}`}
                aria-current={key === selected ? "page" : undefined}
                aria-label={monthLabel(key)}
                className="fl-seg-item"
              >
                {monthLabel(key).slice(0, 3)}
              </Link>
            ))}
        </nav>
      </PageHead>

      <div className="rt-tablero">
        <section className={`rt-queda ${totals.profit < 0 ? "pn-coral" : "pn-lima"}`}>
          <h2>{report.isCurrentMonth ? (totals.profit < 0 ? "Pierdes este mes" : "Te quedan este mes") : monthLabel(report.month)}</h2>
          <p className="rt-queda-n" data-largo={profit.length > 5 ? "" : undefined}>
            {profit}
          </p>
          <p>
            {share === null
              ? "Todavía no entra dinero este mes."
              : share < 0
                ? "Gastas más de lo que entra."
                : `${share} de cada 100 dólares que entran son ganancia.`}
          </p>
          <dl>
            <div>
              <dt>Entraron</dt>
              <dd>{money(totals.revenue)}</dd>
              <dd>{totals.payingAccounts === 1 ? "1 cliente pagando" : `${totals.payingAccounts} clientes pagando`}</dd>
            </div>
            <div>
              <dt>Gasto de IA</dt>
              <dd>{minus(totals.aiCost)}</dd>
              {projectedAi !== null && <dd>A fin de mes serían {money(projectedAi)}</dd>}
            </div>
            <div>
              <dt>Comisiones</dt>
              <dd>{minus(totals.fees)}</dd>
              <dd>Mercado Pago, cerca del 4%</dd>
            </div>
            <div>
              <dt>Gastos fijos</dt>
              <dd>{minus(totals.fixedCosts)}</dd>
            </div>
          </dl>
        </section>

        <div className="rt-lado">
          <div className="rt-dos">
            <section className="pn-card pn-gris">
              <h2 className="pn-t">En qué se va la IA</h2>
              {totals.aiCost > 0 ? <CostList breakdown={totals.breakdown} total={totals.aiCost} /> : <p className="rt-nota">Sin gasto de IA este mes.</p>}
              {totals.contacts > 0 && totals.aiCost > 0 && (
                <p className="rt-nota">
                  Atender a cada persona te cuesta {usd.format(totals.aiCost / totals.contacts)}. Para recargar Anthropic y OpenAI, súmale 30% al gasto de fin de mes.
                </p>
              )}
            </section>
            <section className="pn-card">
              <h2 className="pn-t">Gastos fijos</h2>
              <ul className="rt-lista">
                {FIXED_COSTS_USD.map((c) => (
                  <li key={c.label}>
                    <span className="text-ink-muted">{c.label}</span>
                    <b>{usd.format(c.amount)}</b>
                  </li>
                ))}
              </ul>
              <p className="rt-nota">¿Cambió algún gasto? Pídelo y se actualiza aquí.</p>
            </section>
          </div>

          {losing.length > 0 && (
            <section className="pn-card pn-coral">
              <h2 className="pn-t">
                {losing.length === 1 ? "1 cliente te deja" : `${losing.length} clientes te dejan`} menos de 30 de cada 100 dólares
              </h2>
              <p className="mt-1 text-ink-muted">Opciones: pasar al modelo económico (Haiku), ofrecer un plan mayor o revisar el precio.</p>
            </section>
          )}

          <section className="pn-card">
            <h2 className="pn-t">Quién deja menos</h2>
            {report.accounts.length === 0 ? (
              <p className="rt-nota">Todavía no hay clientes.</p>
            ) : (
              <div className="mt-3 grid gap-2">
                {report.accounts.map((a) => (
                  <Account key={a.key} a={a} />
                ))}
              </div>
            )}
            <p className="rt-nota">Lo que cobra Meta por WhatsApp lo paga cada cliente en su cuenta, por eso no sale aquí.</p>
          </section>

          <section className="pn-card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="pn-t">Lo que gastas tú probando</h2>
              <b className="text-xl font-semibold tabular-nums">{usd.format(report.agencyTests.total)}</b>
            </div>
            {report.agencyTests.total > 0 && <CostList breakdown={report.agencyTests.breakdown} total={report.agencyTests.total} />}
            <p className="rt-nota">
              Es lo que usas tú con IA, en tu cuenta o en la de un cliente. Ya está sumado en el gasto de IA. Tus chats de prueba por WhatsApp salen arriba, en «(mi cuenta)».
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
