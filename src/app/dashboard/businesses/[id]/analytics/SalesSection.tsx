import Link from "next/link";
import { ENOUGH_TO_JUDGE } from "@/lib/customerFunnel";
import type { SalesSummary } from "@/lib/salesMetrics";
import { formatMoney } from "@/lib/websiteContentV2";
import { Card, Donut, KpiTile, Legend } from "../redes/DashboardParts";
import { LevelPill } from "../redes/kpiParts";
import { BagIcon, FunnelIcon, SalesIcon, TicketIcon } from "./StatIcons";

function closeRateLevel(rate: number | null) {
  if (rate === null) return null;
  return rate >= 15 ? "good" : rate >= 5 ? "ok" : "weak";
}

function BarList({ rows, format }: { rows: { name: string; value: number }[]; format: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{r.name}</span>
            <span className="fl-mono flex-none font-semibold tabular-nums text-ink">{format(r.value)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-2">
            <div className="h-full rounded-full" style={{ width: `${Math.max(4, (r.value / max) * 100)}%`, background: "var(--series-fb)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * "Ventas" on the KPIs page: what the business sold, from the sales its team
 * registers in the CRM, and how much of it came through chats the AI
 * answered — the "tu agente generó $X" number.
 */
export function SalesSection({ businessId, summary }: { businessId: string; summary: SalesSummary }) {
  const money = (v: number) => formatMoney(v, summary.currency);
  const crmHref = `/dashboard/businesses/${businessId}/crm`;
  const aiShare = summary.revenue > 0 ? Math.round((summary.aiRevenue / summary.revenue) * 100) : 0;
  const closeLevel = summary.newContacts >= ENOUGH_TO_JUDGE ? closeRateLevel(summary.closeRate) : null;

  return (
    <section className="space-y-3" aria-label="Ventas">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Ventas</h2>
        <Link href={crmHref} className="pn-btn">
          Registrar una venta
        </Link>
      </div>

      {summary.otherCurrencies.length > 0 && (
        <p className="rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-[13px] text-ink-muted">
          También vendiste en otra moneda:{" "}
          {summary.otherCurrencies.map((o, i) => (
            <span key={o.currency}>
              {i > 0 && " · "}
              <strong className="text-ink">{formatMoney(o.revenue, o.currency)}</strong> ({o.count} {o.count === 1 ? "venta" : "ventas"})
            </span>
          ))}
          . No se suma a las cifras de abajo ({summary.currency}).
        </p>
      )}

      {summary.count === 0 ? (
        <div className="fl-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-ink-muted">
            <strong className="text-ink">Sin ventas en este período.</strong> Registra una desde el contacto en el CRM o pásalo a «Ganado» y verás aquí tus ingresos y lo que vendió tu agente.
          </p>
          <Link href={crmHref} className="flex-none rounded-lg bg-accent px-4 py-2 text-center text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
            Ir al CRM
          </Link>
        </div>
      ) : (
        <>
          <div className="pn-rejilla">
            <KpiTile
              label="Ingresos"
              value={money(summary.revenue)}
              now={summary.revenue}
              before={summary.previousRevenue}
              icon={<SalesIcon />}
              hint="Suma de las ventas registradas. La flecha compara con el período anterior"
            />
            <KpiTile label="Ventas" value={summary.count.toLocaleString("es-CO")} icon={<BagIcon />} hint="Compras cerradas en el período" footer={<span className="text-ink-muted">cerradas</span>} />
            <KpiTile
              label="Ticket promedio"
              value={summary.avgTicket === null ? "—" : money(summary.avgTicket)}
              icon={<TicketIcon />}
              hint="Lo que deja cada venta en promedio"
              footer={<span className="text-ink-muted">por venta</span>}
            />
            <KpiTile
              label="Tasa de cierre"
              value={summary.closeRate === null ? "—" : `${Math.round(summary.closeRate)}%`}
              icon={<FunnelIcon />}
              hint="De los clientes que te escribieron por primera vez en el período, cuántos compraron. Meta: 15% o más"
              footer={
                <span className="flex flex-wrap items-center gap-2 text-ink-muted">
                  {summary.newContacts > 0 ? `${summary.newBuyers.toLocaleString("es-CO")} de ${summary.newContacts.toLocaleString("es-CO")} clientes nuevos` : "sin clientes nuevos"}
                  {closeLevel && <LevelPill level={closeLevel} />}
                </span>
              }
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <Card title="Lo que generó tu agente">
              {summary.aiCount > 0 ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Donut
                    slices={[
                      { label: "Con la IA", value: summary.aiRevenue, color: "var(--series-ig)" },
                      { label: "Resto", value: Math.max(0, summary.revenue - summary.aiRevenue), color: "#5d655a" },
                    ]}
                    center={`${aiShare}%`}
                    sub="de tus ingresos"
                  />
                  <Legend
                    rows={[
                      { label: "Con la IA", value: money(summary.aiRevenue), color: "var(--series-ig)" },
                      { label: "Resto", value: money(Math.max(0, summary.revenue - summary.aiRevenue)), color: "#5d655a" },
                    ]}
                  />
                </div>
              ) : (
                <p className="text-sm text-ink-muted">Ninguna venta de este período pasó por la IA</p>
              )}
            </Card>
            <Card title="Lo que más vendes">
              {summary.topProducts.length > 0 ? (
                <BarList rows={summary.topProducts.slice(0, 5).map((p) => ({ name: p.name, value: p.revenue }))} format={money} />
              ) : (
                <p className="text-sm text-ink-muted">Sin productos registrados</p>
              )}
            </Card>
            <Card title="Últimas ventas">
              <ul className="divide-y divide-border">
                {summary.recent.map((s) => {
                  const body = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{s.customer ?? "Cliente"}</p>
                        <p className="truncate text-xs text-ink-muted">
                          {s.quantity > 1 ? `${s.quantity} × ` : ""}
                          {s.productName ?? "Venta"} · {s.closedAt.toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "America/Bogota" })}
                          {s.aiAssisted && <span className="text-accent"> · con IA</span>}
                        </p>
                      </div>
                      <span className="fl-mono flex-none text-sm font-semibold tabular-nums text-ink">{money(s.amount)}</span>
                    </>
                  );
                  return (
                    <li key={s.id}>
                      {s.conversationId ? (
                        <Link href={`/dashboard/businesses/${businessId}/conversations/${s.conversationId}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 transition hover:bg-surface-2">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 py-2">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      )}

      {summary.productClicks.length > 0 && (
        <Card title="Los más pedidos desde tu web">
          <BarList rows={summary.productClicks.map((p) => ({ name: p.name, value: p.clicks }))} format={(v) => `${v} ${v === 1 ? "clic" : "clics"}`} />
        </Card>
      )}
    </section>
  );
}
