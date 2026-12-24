import { Icon } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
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
import { AudienceCard, BestPosts, Card, Change, EngagementCard, Sparkline } from "./DashboardParts";
import { NetworkSwitch, type NetworkFilter } from "./NetworkSwitch";
import { DateRangePicker } from "./DateRangePicker";
import { RedesHead } from "./RedesHead";
import { moneyFormatter } from "./format";
import { organicHighlights } from "@/lib/contentKpis";
import { PostsTable, type PeriodLinks } from "./tables";
import { ContentDiagnosisPanel } from "./ContentDiagnosisPanel";
import { FormatReactionCard, OrganicHighlights, VideoWatchCard } from "./OrganicInsights";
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
      <EmptyState scene="redes" title="Consultaste muchas fechas seguidas">
        Espera unos minutos o vuelve a unas fechas que ya viste.
      </EmptyState>
    );
  }
  if (data.needsReconnect) return <Reconnect businessId={businessId} canManage={canManage} />;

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
  // The first piece of advice: what the AI said last time, or what the numbers already show.
  const idea = initialDiagnosis?.diagnosis.recomendaciones[0] ?? organicHighlights(posts)[0]?.text ?? "La IA mira lo que ya le gusta a tu gente y te da ideas listas para publicar.";
  const showAudience = data.audience?.ok && data.audience.data && networks.includes("instagram") ? data.audience.data : null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <NetworkSwitch value={red} available={[...available]} />
        <div className="ml-auto">
          <RefreshButton businessId={businessId} updatedLabel={updatedLabel(data.fetchedAt)} />
        </div>
      </div>

      {networks.map((n) => {
        const r = data[n]!;
        return r.ok ? null : <SectionError key={n} error={`${n === "facebook" ? "Facebook" : "Instagram"}: ${r.error}`} />;
      })}

      {okNetworks.length > 0 && (
        <>
          <div className="rd-tablero">
            <section className="pn-card pn-gris rd-vistas">
              <header>
                <h2 className="pn-t">Veces que te vieron</h2>
                <Change now={views} before={viewsPrev} />
              </header>
              <div>
                <p className="pn-gran-n">{fmt(views)}</p>
                <Sparkline
                  days={days}
                  label="Vistas por día"
                  series={okNetworks.flatMap((n) => {
                    const d = (data[n] as { ok: true; data: NetworkSummary }).data;
                    return d.viewsSeries ? [d.viewsSeries] : [];
                  })}
                />
              </div>
            </section>

            <section className="pn-card pn-dato rd-seguidores">
              <h2 className="pn-dato-t">Seguidores nuevos</h2>
              <p className="pn-dato-n">{gained == null ? "—" : `${gained > 0 ? "+" : ""}${fmt(gained)}`}</p>
              <p className="pn-dato-p">
                {okNetworks.length > 1
                  ? okNetworks.map((n) => `${n === "facebook" ? "Facebook" : "Instagram"} ${fmt((data[n] as { ok: true; data: NetworkSummary }).data.followers)}`).join(" · ")
                  : `${fmt(followers)} en total`}
              </p>
            </section>
            <section className="pn-card pn-dato rd-interacciones">
              <h2 className="pn-dato-t">Interacciones</h2>
              <p className="pn-dato-n">{fmt(engagement)}</p>
              <p className="pn-dato-p">
                <Change now={engagement} before={engagementPrev} />
                {rate != null && <span className="block">{dec(rate, 1)} por cada 100 vistas</span>}
              </p>
            </section>

            <section className="pn-card pn-lima rd-ideas">
              <h2 className="pn-t">Qué publicar esta semana</h2>
              <p>{idea}</p>
              <a href="#diagnostico" className="pn-btn">
                <Icon name="sparkles" /> Ver ideas con IA
              </a>
            </section>

            <section className="pn-card rd-top">
              <h2 className="pn-t">Lo que mejor funcionó</h2>
              {data.posts?.ok ? <BestPosts posts={posts} /> : <p className="text-ink-muted">Meta no devolvió las publicaciones.</p>}
            </section>

            {data.ads && (
              <section className="pn-card rd-anuncios">
                <h2 className="pn-t">Tus anuncios</h2>
                {data.ads.ok ? (
                  <div>
                    <p className="pn-dato-n">{moneyFormatter(data.ads.data.currency)(data.ads.data.totals.spend)}</p>
                    <p className="pn-dato-p">
                      invertidos
                      {(data.ads.data.totals.conversations ?? 0) > 0
                        ? `, ${fmt(data.ads.data.totals.conversations)} conversaciones`
                        : data.ads.data.totals.linkClicks
                          ? `, ${fmt(data.ads.data.totals.linkClicks)} clics`
                          : ""}
                    </p>
                  </div>
                ) : (
                  <p className="text-ink-muted">{data.ads.error}</p>
                )}
                <Link href={`/dashboard/businesses/${businessId}/redes/anuncios`} className="pn-btn">
                  Ver campañas
                </Link>
              </section>
            )}
          </div>

          <div className="rd-dos">
            <Card title="Seguidores nuevos por día">
              <NetworkChart
                days={days}
                label="Seguidores nuevos por día"
                emptyText="Meta todavía no tiene el historial"
                series={okNetworks.map((n) => ({ key: n, values: dailyChange((data[n] as { ok: true; data: NetworkSummary }).data.followersSeries, days) }))}
              />
            </Card>
            <Card title="Vistas por día">
              <NetworkChart
                days={days}
                label="Vistas por día"
                series={okNetworks.flatMap((n) => {
                  const d = (data[n] as { ok: true; data: NetworkSummary }).data;
                  return d.viewsSeries ? [{ key: n, values: d.viewsSeries }] : [];
                })}
              />
            </Card>
            {data.posts?.ok && posts.length > 0 && (
              <Card title="Cómo reacciona la gente">
                <EngagementCard rate={rate} posts={posts} />
              </Card>
            )}
            {showAudience && (
              <Card title="Quién te sigue en Instagram">
                <AudienceCard audience={showAudience} />
              </Card>
            )}
            {data.posts?.ok && (
              <>
                <FormatReactionCard posts={posts} />
                <VideoWatchCard posts={posts} />
              </>
            )}
          </div>
        </>
      )}

      {data.posts && (
        <div id="diagnostico" className="scroll-mt-20">
          <ContentDiagnosisPanel businessId={businessId} initial={initialDiagnosis} />
        </div>
      )}

      {data.posts?.ok && <OrganicHighlights posts={posts} />}

      {data.posts?.ok && (
        <details className="pn-card rd-todas" open={tableOpen}>
          <summary>
            Todas las publicaciones <span className="pn-chip">{posts.length}</span>
          </summary>
          <PostsTable posts={posts} periods={periods} />
        </details>
      )}
    </>
  );
}

function Reconnect({ businessId, canManage }: { businessId: string; canManage: boolean }) {
  return (
    <EmptyState
      scene="redes"
      title="Tu conexión con Facebook venció"
      actions={
        canManage && (
          <a href={`/api/social/meta/connect?businessId=${businessId}`} className="pn-btn pn-btn-lima">
            Reconectar con Facebook
          </a>
        )
      }
    >
      Meta pide iniciar sesión de nuevo cada cierto tiempo. No pierdes nada de lo guardado.
    </EmptyState>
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
    <div className="pn-pagina">
      <RedesHead businessId={id} active="metricas">
        {hasSelection && <DateRangePicker value={range} today={today} align="right" />}
        {connection && hasSelection && (
          <MoreMenu label="Tus cuentas">
            <p className="px-3 py-2 text-sm text-ink-muted">
              {[connection.fbPageName, connection.igUsername && `@${connection.igUsername}`, connection.adAccountName && `Anuncios: ${connection.adAccountName}`].filter(Boolean).map((t) => (
                <span key={t} className="block truncate text-ink">
                  {t}
                </span>
              ))}
            </p>
            {canManage && (
              <>
                <Link href="?choose=1" className="pn-op">
                  <Icon name="shuffle" /> Cambiar cuentas
                </Link>
                {/* Logs in with Meta again (e.g. to accept new permissions) keeping everything saved here. */}
                <a href={`/api/social/meta/connect?businessId=${id}`} className="pn-op" title="Vuelve a iniciar sesión con Facebook para aceptar permisos nuevos, sin perder nada">
                  <Icon name="refresh" /> Reconectar
                </a>
                <DisconnectButton businessId={id} />
              </>
            )}
          </MoreMenu>
        )}
      </RedesHead>

      {error && ERRORS[error] && <p className="pn-card pn-coral">{ERRORS[error]}</p>}

      {!connection ? (
        <EmptyState
          scene="redes"
          title="Conecta tus redes"
          actions={
            canManage && (
              <a href={`/api/social/meta/connect?businessId=${id}`} className="pn-btn pn-btn-lima">
                Conectar con Facebook
              </a>
            )
          }
        >
          {canManage
            ? "Verás cuánta gente te ve, qué publicar y qué hacer con cada anuncio. Solo leemos: no publicamos ni tocamos tus anuncios."
            : "Pídele al dueño del negocio que conecte su cuenta de Facebook."}
        </EmptyState>
      ) : !hasSelection ? (
        (picker ?? <p className="pn-card text-ink-muted">El dueño del negocio todavía no eligió qué página y cuenta publicitaria medir.</p>)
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
