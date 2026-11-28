import type { SocialPost } from "@/lib/metaSocial";
import { formatPerformance, organicHighlights, readOrganicVideos } from "@/lib/contentKpis";
import { shortDate } from "./format";
import { BarList, ToneList, type BarRow } from "./kpiParts";
import { Card } from "./DashboardParts";
import { Section, dec, fmt } from "./ui";

// Métricas: how each kind of post reacts, and how long people watch each video. Meta gives the average watch time and
// the plays of an organic video but not the 3-second hook or the % watched; those only exist for ads (Anuncios).

const NETWORK_LABEL = { facebook: "Facebook", instagram: "Instagram" } as const;

/** "Reacción por tipo de publicación": reactions per 100 views for Reel, Foto, Carrusel… */
export function FormatReactionCard({ posts }: { posts: SocialPost[] }) {
  const formats = formatPerformance(posts).filter((f) => f.rate != null);
  if (formats.length === 0) return null;
  const topRate = Math.max(...formats.map((f) => f.rate ?? 0), 0.0001);
  // One post of a kind says nothing: only kinds with two or more compete for "la que mejor funciona".
  const topKind = formats.find((f) => f.count >= 2)?.type;
  const rows: BarRow[] = formats.map((f) => ({
    key: f.type,
    label: `${f.type} (${f.count})`,
    pct: ((f.rate ?? 0) / topRate) * 100,
    value: `${dec(f.rate, 1)}%`,
    note: `${fmt(f.avgViews)} vistas en promedio`,
    badge: f.type === topKind && formats.filter((x) => x.count >= 2).length > 1 ? { text: "La que mejor funciona", tone: "good" } : undefined,
  }));
  return (
    <Card title="Reacción por tipo de publicación">
      <BarList rows={rows} color="var(--series-ig)" />
    </Card>
  );
}

/** "Qué contenido funciona": what to do first, and the average watch time of each video. */
export function OrganicInsights({ posts }: { posts: SocialPost[] }) {
  if (posts.length === 0) return null;
  const highlights = organicHighlights(posts);
  const { rows: videos, medianWatch } = readOrganicVideos(posts);
  if (highlights.length === 0 && videos.length === 0) return null;
  const shown = videos.slice(0, 6);
  const maxWatch = Math.max(...shown.map((v) => v.watchSeconds), 0.0001);

  return (
    <Section title="Qué contenido funciona">
      {highlights.length > 0 && (
        <div className="fl-card-hero space-y-3 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Lo primero que haría</p>
          <ToneList items={highlights} />
        </div>
      )}

      {shown.length > 0 && (
        <Card title="Tiempo que se ven tus videos">
          {medianWatch != null && (
            <p className="-mt-1 mb-3 text-sm text-ink-muted">
              Promedio <span className="font-bold tabular-nums text-ink">{dec(medianWatch, 1)} s</span>
            </p>
          )}
          <ul className="space-y-3">
            {shown.map(({ post, watchSeconds }) => (
              <li key={post.id} className="flex items-center gap-3">
                {post.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.thumbnail} alt="" className="h-11 w-11 flex-none rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-surface-2 text-[10px] text-ink-faint">{post.type}</span>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <span className="h-2 w-2 flex-none rounded-full" style={{ background: post.network === "facebook" ? "var(--series-fb)" : "var(--series-ig)" }} />
                    {NETWORK_LABEL[post.network]} · {post.type} · {shortDate(post.publishedAt)}
                  </p>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(3, (watchSeconds / maxWatch) * 100)}%`, background: post.network === "facebook" ? "var(--series-fb)" : "var(--series-ig)" }} />
                  </div>
                </div>
                <div className="w-32 flex-none text-right leading-tight">
                  <p className="text-sm font-bold tabular-nums text-ink">{dec(watchSeconds, 1)} s</p>
                  {post.views != null && <p className="whitespace-nowrap text-[11px] tabular-nums text-ink-muted">{fmt(post.views)} reproducciones</p>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Section>
  );
}
