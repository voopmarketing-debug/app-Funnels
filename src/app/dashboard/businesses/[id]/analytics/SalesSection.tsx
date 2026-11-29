import Link from "next/link";
import type { SalesSummary } from "@/lib/salesMetrics";
import { formatMoney } from "@/lib/websiteContentV2";
import { Card, Change, ColumnChart, Donut, KpiTile, Legend } from "../redes/DashboardParts";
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
          <div className="h-1.5 rounded-full bg-border">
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
  const closeLevel = closeRateLevel(summary.closeRate);

  return (
    <section className="space-y-4" aria-label="Ventas">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-ink">Ventas</h2>
        <Link href={crmHref} className="text-sm font-semibold text-accent hover:underline">
          Registrar una venta en el CRM →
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
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <KpiTile
              label="Ingresos"
              value={money(summary.revenue)}
              now={summary.revenue}
              before={summary.previousRevenue}
              tone="fb"
              icon={<SalesIcon />}
              hint="Suma de las ventas registradas. La flecha compara con el período anterior"
            />
            <KpiTile label="Ventas" value={summary.count.toLocaleString("es-CO")} tone="ig" icon={<BagIcon />} hint="Compras cerradas en el período" footer={<span className="text-ink-muted">cerradas</span>} />
            <KpiTile
              label="Ticket promedio"
              value={summary.avgTicket === null ? "—" : money(summary.avgTicket)}
              tone="amber"
              icon={<TicketIcon />}
              hint="Lo que deja cada venta en promedio"
              footer={<span className="text-ink-muted">por venta</span>}
            />
            <KpiTile
              label="Tasa de cierre"
              value={summary.closeRate === null ? "—" : `${Math.round(summary.closeRate)}%`}
              tone="violet"
              icon={<FunnelIcon />}
              hint="De cada 100 clientes nuevos, cuántos compran. Meta: 15% o más"
              footer={closeLevel ? <LevelPill level={closeLevel} /> : undefined}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Lo que generó tu agente">
              {summary.aiCount > 0 ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Donut
                    slices={[
                      { label: "Con la IA", value: summary.aiRevenue, color: "var(--series-ig)" },
                      { label: "Resto", value: Math.max(0, summary.revenue - summary.aiRevenue), color: "var(--surface-2)" },
                    ]}
                    center={`${aiShare}%`}
                    sub="de tus ingresos"
                  />
                  <Legend
                    rows={[
                      { label: "Con la IA", value: money(summary.aiRevenue), color: "var(--series-ig)" },
                      { label: "Resto", value: money(Math.max(0, summary.revenue - summary.aiRevenue)), color: "var(--ink-faint)" },
                    ]}
                  />
                </div>
              ) : (
                <p className="text-sm text-ink-muted">Ninguna venta de este período pasó por la IA</p>
              )}
            </Card>
            <Card title="Lo que más vendes">
              {summary.topProducts.length > 0 ? (
                <ColumnChart
                  color="var(--series-fb)"
                  columns={summary.topProducts.slice(0, 5).map((p, i) => ({
                    key: `${p.name}-${i}`,
                    label: p.name,
                    value: p.revenue,
                    text: money(p.revenue),
                    hint: `${p.count} ${p.count === 1 ? "venta" : "ventas"}`,
                  }))}
                />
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
