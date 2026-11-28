import type { SocialPost } from "@/lib/metaSocial";
import { formatPerformance, organicHighlights, readOrganicVideos } from "@/lib/contentKpis";
import { shortDateTime } from "./format";
import { BarList, ToneList, type BarRow } from "./kpiParts";
import { ChartCard, Section, dec, fmt } from "./ui";

// Métricas, under "Tu contenido": what kind of content works and why (formats,
// how long people watch each video, what gets saved and shared) and who sees
// it. Meta gives the average watch time of an organic video but not the
// 3-second hook or the % watched, so those only appear for ads.

const NETWORK_LABEL = { facebook: "Facebook", instagram: "Instagram" } as const;
const VERSUS = { above: { text: "Retiene más que tus otros videos", tone: "good" }, similar: { text: "Retiene como tus otros videos", tone: "warn" }, below: { text: "Retiene menos que tus otros videos", tone: "bad" } } as const;

export function OrganicInsights({ posts }: { posts: SocialPost[] }) {
  if (posts.length === 0) return null;
  const highlights = organicHighlights(posts);
  const formats = formatPerformance(posts).filter((f) => f.rate != null);
  const topRate = Math.max(...formats.map((f) => f.rate ?? 0), 0.0001);
  const { rows: videos, medianWatch } = readOrganicVideos(posts);

  // One post of a kind says nothing: only kinds with two or more compete for "la que mejor funciona".
  const topKind = formats.find((f) => f.count >= 2)?.type;
  const formatRows: BarRow[] = formats.map((f) => ({
    key: f.type,
    label: `${f.type} (${f.count})`,
    pct: ((f.rate ?? 0) / topRate) * 100,
    value: `${dec(f.rate, 1)}%`,
    note: `${fmt(f.avgViews)} vistas en promedio`,
    badge: f.type === topKind && formats.filter((x) => x.count >= 2).length > 1 ? { text: "La que mejor funciona", tone: "good" } : undefined,
  }));

  return (
    <Section title="Qué contenido funciona">
      {highlights.length > 0 && (
        <div className="fl-card-hero space-y-3 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Lo primero que haría</p>
          <ToneList items={highlights} />
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {formatRows.length > 0 && (
          <ChartCard title="Reacción por tipo de publicación">
            <BarList rows={formatRows} color="var(--series-ig)" />
          </ChartCard>
        )}

        {videos.length > 0 && (
          <ChartCard
            title="Cuánto ve la gente tus videos"
            subtitle={medianWatch != null ? `Promedio: ${dec(medianWatch, 1)} segundos por video` : undefined}
          >
            <ul className="space-y-4">
              {videos.slice(0, 5).map(({ post, watchSeconds, versus, savesPer1000, sharesPer1000, tips }) => (
                <li key={post.id} className="flex gap-3">
                  {post.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.thumbnail} alt="" className="h-14 w-14 flex-none rounded-lg object-cover" loading="lazy" />
                  ) : (
                    <span className="flex h-14 w-14 flex-none items-center justify-center rounded-lg bg-surface-2 text-[10px] text-ink-faint">{post.type}</span>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-ink-muted">
                      {NETWORK_LABEL[post.network]} · {post.type} · {shortDateTime(post.publishedAt)}
                    </p>
                    <p className="line-clamp-1 text-sm text-ink">{post.text || <span className="text-ink-faint">Sin texto</span>}</p>
                    <p className="text-xs text-ink-muted">
                      <span className="font-semibold tabular-nums text-ink">{dec(watchSeconds, 1)} s</span> de promedio · {VERSUS[versus].text.toLowerCase()}
                      {savesPer1000 != null && <> · {dec(savesPer1000, 0)} guardados por mil</>}
                      {sharesPer1000 != null && <> · {dec(sharesPer1000, 0)} compartidos por mil</>}
                    </p>
                    <ToneList items={tips} className="text-sm" />
                    {post.permalink && (
                      <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="text-xs text-accent underline">
                        Ver publicación
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </ChartCard>
        )}
      </div>

    </Section>
  );
}
