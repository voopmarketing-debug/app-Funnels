import { IconText } from "@/components/Icon";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { PageSkeleton } from "@/components/PageSkeleton";
import { daysIn, listAdAccounts, listPages, type SocialPost } from "@/lib/metaSocial";
import { getSocialDashboard, type NetworkSummary } from "@/lib/socialDashboard";
import { addDays, dayLabel, parseRange, rangeLength, todayInColombia, type DayRange } from "@/lib/socialRanges";
import type { ContentDiagnosis } from "@/lib/contentDiagnosis";
import { AccountPicker, DisconnectButton, NetworkChart, RefreshButton } from "./controls";
import { AudienceCard, BestPosts, Card, Change, EngagementCard, FollowersBanner, KpiTile, SummaryList } from "./DashboardParts";
import { NetworkSwitch, type NetworkFilter } from "./NetworkSwitch";
import { DateRangePicker } from "./DateRangePicker";
import { RedesTabs } from "./RedesTabs";
import { PostsTable, type PeriodLinks } from "./tables";
import { ContentDiagnosisPanel } from "./ContentDiagnosisPanel";
import { FormatReactionCard, OrganicHighlights, VideoWatchCard } from "./OrganicInsights";
import { EyeIcon, GridIcon, HeartIcon, PercentIcon, UsersIcon } from "./icons";
import { SectionError, dec, fmt } from "./ui";

/** Day-over-day change of a running total: "new followers per day". */
function dailyChange(series: Record<string, number>, days: string[]): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  days.forEach((day, i) => {
    const prevDay = i > 0 ? days[i - 1] : null;
    out[day] = prevDay && series[day] != null && series[prevDay] != null ? series[day] - series[prevDay] : null;
  });
  return out;
}

function engagementRate(posts: SocialPost[]): number | null {
  const withViews = posts.filter((p) => p.views);
  const views = withViews.reduce((a, p) => a + (p.views ?? 0), 0);
  return views > 0 ? (withViews.reduce((a, p) => a + p.interactions, 0) / views) * 100 : null;
}

function updatedLabel(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "Actualizado ahora";
  return `Actualizado hace ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}`;
}

type InitialDiagnosis = { diagnosis: ContentDiagnosis; generatedAt: string } | null;

async function Dashboard({
  businessId,
  range,
  canManage,
  initialDiagnosis,
  red,
  tableOpen,
}: {
  businessId: string;
  range: DayRange;
  canManage: boolean;
  initialDiagnosis: InitialDiagnosis;
  red: NetworkFilter;
  tableOpen: boolean;
}) {
  const data = await getSocialDashboard(businessId, range);
  if (data.throttled) {
    return (
      <div className="fl-card space-y-1 p-5">
        <h2 className="text-base font-semibold">Consultaste muchos periodos seguidos</h2>
        <p className="text-sm text-ink-muted">Espera unos minutos o vuelve a un periodo que ya viste.</p>
      </div>
    );
  }
  if (data.needsReconnect) {
    return (
      <div className="fl-card-hero space-y-3 p-5">
        <h2 className="text-base font-semibold">Tu conexión con Facebook venció</h2>
        {canManage && (
          <a href={`/api/social/meta/connect?businessId=${businessId}`} className="inline-block rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover">
            Reconectar con Facebook
          </a>
        )}
      </div>
    );
  }

  const days = daysIn(data.range);
  // The period before and the one after (same length), to look at other publications.
  const span = rangeLength(range);
  const href = (r: DayRange) => `?desde=${r.since}&hasta=${r.until}${red !== "todas" ? `&red=${red}` : ""}`;
  const label = (r: DayRange) => `${dayLabel(r.since, false)} – ${dayLabel(r.until, false)}`;
  const prevRange: DayRange = { since: addDays(range.since, -span), until: addDays(range.since, -1) };
  const nextUntil = addDays(range.until, span);
  const today = todayInColombia();
  const nextRange: DayRange | null = range.until >= today ? null : { since: addDays(range.until, 1), until: nextUntil > today ? today : nextUntil };
  const periods: PeriodLinks = { prev: { href: href(prevRange), label: label(prevRange) }, next: nextRange ? { href: href(nextRange), label: label(nextRange) } : null };
  const available = (["facebook", "instagram"] as const).filter((n) => data[n]);
  const networks = red === "todas" ? available : available.filter((n) => n === red);
  const okNetworks = networks.filter((n) => data[n]!.ok);
  const sums = (pick: (n: NetworkSummary) => number | null) => {
    const vals = okNetworks.map((n) => pick((data[n] as { ok: true; data: NetworkSummary }).data)).filter((v): v is number => v != null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  };
  const followers = sums((n) => n.followers);
  const gained = sums((n) => n.followersDelta);
  const views = sums((n) => n.views);
  const viewsPrev = sums((n) => n.viewsPrev);
  const engagement = sums((n) => n.engagement);
  const engagementPrev = sums((n) => n.engagementPrev);
  const allPosts = data.posts?.ok ? data.posts.data : [];
  const posts = allPosts.filter((p) => networks.includes(p.network));
  const rate = engagementRate(posts);
  const showAudience = data.audience?.ok && data.audience.data && networks.includes("instagram") ? data.audience.data : null;

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex justify-end">
        <RefreshButton businessId={businessId} updatedLabel={updatedLabel(data.fetchedAt)} />
      </div>

      {networks.map((n) => {
        const r = data[n]!;
        return r.ok ? null : <SectionError key={n} error={`${n === "facebook" ? "Facebook" : "Instagram"}: ${r.error}`} />;
      })}

      {okNetworks.length > 0 && (
        <>
          <FollowersBanner
            total={followers}
            gained={gained}
            base={followers != null && gained != null ? followers - gained : null}
            networks={okNetworks.map((n) => ({ label: n === "facebook" ? "Facebook" : "Instagram", value: (data[n] as { ok: true; data: NetworkSummary }).data.followers }))}
          />

          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <KpiTile label="Visualizaciones" value={fmt(views)} now={views} before={viewsPrev} tone="fb" icon={<EyeIcon />} hint="Veces que se vio tu contenido" />
            <KpiTile label="Interacciones" value={fmt(engagement)} now={engagement} before={engagementPrev} tone="ig" icon={<HeartIcon />} hint="Reacciones, comentarios y compartidos" />
            <KpiTile label="Publicaciones" value={fmt(data.posts?.ok ? posts.length : null)} tone="amber" icon={<GridIcon />} hint="Lo que publicaste en el período" />
            <KpiTile label="Tasa de interacción" value={rate == null ? "—" : `${dec(rate, 1)}%`} tone="violet" icon={<PercentIcon />} hint="De cada 100 vistas, cuántas interactuaron" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Resumen">
              <SummaryList
                rows={[
                  ...(okNetworks.length > 1
                    ? okNetworks.map((n) => {
                        const d = (data[n] as { ok: true; data: NetworkSummary }).data;
                        return {
                          label: n === "facebook" ? "Facebook" : "Instagram",
                          value: fmt(d.followers),
                          tone: n === "facebook" ? ("fb" as const) : ("ig" as const),
                          icon: <UsersIcon />,
                          change: d.followersDelta != null ? <span className="font-semibold tabular-nums" style={{ color: d.followersDelta >= 0 ? "var(--status-good)" : "var(--status-bad)" }}>{d.followersDelta >= 0 ? "+" : ""}{fmt(d.followersDelta)}</span> : null,
                        };
                      })
                    : [
                        {
                          label: "Seguidores nuevos",
                          value: gained == null ? "—" : `${gained >= 0 ? "+" : ""}${fmt(gained)}`,
                          tone: "fb" as const,
                          icon: <UsersIcon />,
                          change: null,
                        },
                      ]),
                  { label: "Visualizaciones", value: fmt(views), tone: "fb" as const, icon: <EyeIcon />, change: <Change now={views} before={viewsPrev} /> },
                  { label: "Interacciones", value: fmt(engagement), tone: "ig" as const, icon: <HeartIcon />, change: <Change now={engagement} before={engagementPrev} /> },
                  { label: "Publicaciones", value: fmt(data.posts?.ok ? posts.length : null), tone: "amber" as const, icon: <GridIcon />, change: null },
                ]}
              />
            </Card>
            <Card title="Seguidores nuevos por día">
              <NetworkChart
                days={days}
                label="Seguidores nuevos por día"
                emptyText="Meta todavía no tiene el historial"
                series={okNetworks.map((n) => ({ key: n, values: dailyChange((data[n] as { ok: true; data: NetworkSummary }).data.followersSeries, days) }))}
              />
            </Card>
            <Card title="Tasa de interacción">
              {data.posts?.ok ? <EngagementCard rate={rate} posts={posts} /> : <p className="text-sm text-ink-muted">Sin datos</p>}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Alcance por día">
              <NetworkChart
                days={days}
                label="Alcance por día"
                series={okNetworks.flatMap((n) => {
                  const d = (data[n] as { ok: true; data: NetworkSummary }).data;
                  return d.viewsSeries ? [{ key: n, values: d.viewsSeries }] : [];
                })}
              />
            </Card>
            <Card title="Mejores publicaciones">{data.posts?.ok ? <BestPosts posts={posts} /> : <p className="text-sm text-ink-muted">Sin datos</p>}</Card>
          </div>

          {showAudience && (
            <Card title="Audiencia de Instagram">
              <AudienceCard audience={showAudience} />
            </Card>
          )}

          {data.posts?.ok && (
            <div className="grid gap-4 lg:grid-cols-2">
              <FormatReactionCard posts={posts} />
              <VideoWatchCard posts={posts} />
            </div>
          )}
        </>
      )}

      {data.posts?.ok && <OrganicHighlights posts={posts} />}

      {data.posts && <ContentDiagnosisPanel businessId={businessId} initial={initialDiagnosis} />}

      {data.posts?.ok && (
        <details className="group space-y-3" open={tableOpen}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-ink hover:border-accent">
            Todas las publicaciones ({posts.length})
            <span className="text-ink-muted transition group-open:rotate-180" aria-hidden="true">
              ⌄
            </span>
          </summary>
          <div className="pt-3">
            <PostsTable posts={posts} periods={periods} />
          </div>
        </details>
      )}

      {data.ads && (
        <Link
          href={`/dashboard/businesses/${businessId}/redes/anuncios`}
          className="fl-card flex items-center justify-between gap-4 p-4 transition hover:border-accent md:p-5"
        >
          <span className="text-base font-semibold text-ink">Anuncios y campañas</span>
          <span className="flex-none rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink">Ver anuncios →</span>
        </Link>
      )}
    </div>
  );
}

const ERRORS: Record<string, string> = {
  cancelled: "Cancelaste el inicio de sesión con Facebook. Cuando quieras, vuelve a intentarlo.",
  meta: "Meta no completó la conexión. Intenta de nuevo; si sigue fallando, escríbenos a soporte.",
  config: "La conexión con Facebook aún no está activada en la plataforma. Escríbenos a soporte.",
};

export default async function RedesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ desde?: string; hasta?: string; choose?: string; error?: string; red?: string }>;
}) {
  const { id } = await params;
  const { desde, hasta, choose, error, red: redParam } = await searchParams;
  const red: NetworkFilter = redParam === "facebook" || redParam === "instagram" ? redParam : "todas";
  const today = todayInColombia();
  const range = parseRange({ desde, hasta }, today);

  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { name: true, socialConnection: true } } },
  });
  if (!membership) notFound();
  const { business } = membership;
  const connection = business.socialConnection;
  const canManage = membership.role !== "MEMBER";
  const hasSelection = Boolean(connection && (connection.fbPageId || connection.adAccountId));
  const initialDiagnosis: InitialDiagnosis =
    connection?.contentDiagnosis && connection.contentDiagnosisAt
      ? { diagnosis: connection.contentDiagnosis as unknown as ContentDiagnosis, generatedAt: connection.contentDiagnosisAt.toISOString() }
      : null;

  let picker: React.ReactNode = null;
  if (connection?.userAccessToken && canManage && (choose === "1" || !hasSelection)) {
    const token = decryptSecret(connection.userAccessToken);
    const [pages, adAccounts] = await Promise.all([listPages(token).catch(() => []), listAdAccounts(token).catch(() => [])]);
    picker = (
      <AccountPicker
        businessId={id}
        pages={pages.map((p) => ({ id: p.id, name: p.name, igUsername: p.igUsername }))}
        adAccounts={adAccounts}
        currentPageId={connection.fbPageId}
        currentAdAccountId={connection.adAccountId}
      />
    );
  }

  return (
    <div className="min-w-0 space-y-8">
      <header className="space-y-4">
        <Link href={`/dashboard/businesses/${id}`} className="text-sm text-ink-muted underline hover:text-ink">
          ← {business.name}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-2xl font-bold">Redes sociales</h1>
          <RedesTabs businessId={id} active="metricas" />
        </div>
        {hasSelection && (
          <div className="flex flex-wrap items-center gap-3">
            <DateRangePicker value={range} today={today} />
            <NetworkSwitch value={red} available={[...(connection?.fbPageId ? (["facebook"] as const) : []), ...(connection?.igUserId ? (["instagram"] as const) : [])]} />
          </div>
        )}
        {connection && hasSelection && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {connection.fbPageName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-ink">
                <span className="h-2 w-2 rounded-full" style={{ background: "var(--series-fb)" }} />
                {connection.fbPageName}
              </span>
            )}
            {connection.igUsername && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-ink">
                <span className="h-2 w-2 rounded-full" style={{ background: "var(--series-ig)" }} />@{connection.igUsername}
              </span>
            )}
            {connection.adAccountName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-ink"><IconText text={`📣 ${connection.adAccountName}`} /></span>
            )}
            {canManage && (
              <span className="flex items-center gap-3 pl-1 text-ink-muted">
                <Link href={`?choose=1`} className="font-semibold underline hover:text-ink">
                  Cambiar cuentas
                </Link>
                {/* Logs in with Meta again (e.g. to accept new permissions) keeping everything saved here. */}
                <a
                  href={`/api/social/meta/connect?businessId=${id}`}
                  title="Vuelve a iniciar sesión con Facebook para aceptar permisos nuevos, sin perder nada"
                  className="font-semibold underline hover:text-ink"
                >
                  Reconectar
                </a>
                <DisconnectButton businessId={id} />
              </span>
            )}
          </div>
        )}
      </header>

      {error && ERRORS[error] && <div className="rounded-xl border border-border bg-surface p-4 text-sm text-ink">{ERRORS[error]}</div>}

      {!connection ? (
        <section className="fl-card-hero space-y-4 p-6">
          <h2 className="text-lg font-semibold">Conecta tus redes de Meta</h2>
          <ul className="space-y-1.5 text-sm text-ink-muted">
            <li>• Seguidores, alcance e interacciones de tu página de Facebook y tu Instagram.</li>
            <li>• Tus mejores publicaciones y un diagnóstico con IA con ideas de contenido listas para publicar.</li>
            <li>• Tus anuncios: inversión, costo por resultado, conversaciones, CTR, CPC, CPM y qué hacer con cada campaña.</li>
          </ul>
          <p className="text-xs text-ink-faint">Solo pedimos permisos de lectura: no publicamos nada ni tocamos tus anuncios.</p>
          {canManage ? (
            <a href={`/api/social/meta/connect?businessId=${id}`} className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white" style={{ background: "#1877f2" }}>
              Conectar con Facebook
            </a>
          ) : (
            <p className="text-sm text-ink-muted">Pídele al dueño del negocio que conecte su cuenta de Facebook.</p>
          )}
        </section>
      ) : !hasSelection ? (
        (picker ?? <p className="text-sm text-ink-muted">El dueño del negocio todavía no eligió qué página y cuenta publicitaria medir.</p>)
      ) : (
        <>
          {picker}
          <Suspense key={`${range.since}:${range.until}:${red}`} fallback={<PageSkeleton />}>
            <Dashboard businessId={id} range={range} canManage={canManage} initialDiagnosis={initialDiagnosis} red={red} tableOpen={Boolean(desde)} />
          </Suspense>
        </>
      )}
    </div>
  );
}
