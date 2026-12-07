import type { SocialPost } from "@/lib/metaSocial";
import { formatPerformance, organicHighlights, readOrganicVideos } from "@/lib/contentKpis";
import { shortDate } from "./format";
import { ToneList } from "./kpiParts";
import { BarRows, Card } from "./DashboardParts";
import { Section, dec, fmt } from "./ui";

// Métricas: how each kind of post reacts and how long people watch each video (both as bars) and what to do first.
// Meta gives the average watch time and the plays of an organic video but not the 3-second hook or the % watched; those
// only exist for ads (Anuncios).

const NETWORK_LABEL = { facebook: "Facebook", instagram: "Instagram" } as const;

/** "Reacción por tipo de publicación": reactions per 100 views for Reel, Foto, Carrusel… as bars. */
export function FormatReactionCard({ posts }: { posts: SocialPost[] }) {
  const formats = formatPerformance(posts).filter((f) => f.rate != null);
  if (formats.length === 0) return null;
  // One post of a kind says nothing: only kinds with two or more compete for "la que mejor funciona".
  const topKind = formats.find((f) => f.count >= 2)?.type;
  const competing = formats.filter((x) => x.count >= 2).length > 1;
  return (
    <Card title="Reacción por tipo de publicación">
      <p className="-mt-1 mb-4 text-sm text-ink-muted">Reacciones por cada 100 vistas. El número entre paréntesis es cuántas publicaciones hay de ese tipo.</p>
      <BarRows
        rows={formats.slice(0, 6).map((f) => ({
          key: f.type,
          label: `${f.type} (${f.count})`,
          sub: `${fmt(f.avgViews)} vistas`,
          value: f.rate ?? 0,
          text: `${dec(f.rate, 1)}%`,
          best: competing && f.type === topKind,
        }))}
      />
    </Card>
  );
}

/** "Tiempo que se ven tus videos": one bar per video, as long as the seconds watched on average. */
export function VideoWatchCard({ posts }: { posts: SocialPost[] }) {
  const { rows: videos, medianWatch } = readOrganicVideos(posts);
  if (videos.length === 0) return null;
  return (
    <Card title="Tiempo que se ven tus videos">
      {medianWatch != null && (
        <p className="-mt-1 mb-3 text-sm text-ink-muted">
          Promedio <span className="font-bold tabular-nums text-ink">{dec(medianWatch, 1)} s</span>
        </p>
      )}
      <BarRows
        color="var(--series-fb)"
        rows={videos.slice(0, 5).map(({ post, watchSeconds }) => ({
          key: post.id,
          label: `${NETWORK_LABEL[post.network]} · ${post.type} · ${shortDate(post.publishedAt).replace(/ \d{4}$/, "")}`,
          value: watchSeconds,
          text: `${dec(watchSeconds, 1)} s`,
          thumbnail: post.thumbnail,
          kind: post.type,
          best: false,
        }))}
      />
    </Card>
  );
}

/** "Qué contenido funciona": what to do first. */
export function OrganicHighlights({ posts }: { posts: SocialPost[] }) {
  const highlights = organicHighlights(posts);
  if (highlights.length === 0) return null;
  return (
    <Section title="Qué contenido funciona">
      <div className="fl-card-hero space-y-3 p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Lo primero que haría</p>
        <ToneList items={highlights} />
      </div>
    </Section>
  );
}
