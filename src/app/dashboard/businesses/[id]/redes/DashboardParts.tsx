import Link from "next/link";
import type { ReactNode } from "react";
import type { InstagramAudience, SocialPost } from "@/lib/metaSocial";
import { shortDate } from "./format";
import { dec, fmt } from "./ui";

// The pieces of the Métricas dashboard: a big followers banner, four headline numbers, a summary list, a donut for the
// engagement rate, who the audience is and the best posts. Everything is numbers and small charts, no explanations.

type Tone = "fb" | "ig" | "accent" | "amber" | "violet";
const TONE_BG: Record<Tone, string> = {
  fb: "var(--series-fb)",
  ig: "var(--series-ig)",
  accent: "var(--accent)",
  amber: "#d99200",
  violet: "#7c5cf0",
};

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`fl-card min-w-0 p-4 md:p-5 ${className}`}>
      {title && <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink">{title}</h3>}
      {children}
    </section>
  );
}

/** "+8,6%" in green / red, or nothing when there is nothing to compare with. */
export function Change({ now, before, className = "", invert = false }: { now: number | null | undefined; before: number | null | undefined; className?: string; /** Lower is better (costs): a drop shows green. */ invert?: boolean }) {
  if (now == null || before == null || before === 0) return null;
  const pct = ((now - before) / before) * 100;
  if (!Number.isFinite(pct)) return null;
  const flat = Math.abs(pct) < 0.05;
  const up = pct >= 0;
  return (
    <span className={`font-semibold tabular-nums ${className}`} style={{ color: flat ? "var(--ink-muted)" : up !== invert ? "var(--status-good)" : "var(--status-bad)" }}>
      {flat ? "" : up ? "▲ " : "▼ "}
      {Math.abs(pct).toFixed(1).replace(".", ",")}%
    </span>
  );
}

// ---- Banner -------------------------------------------------------------------------------------------------------

export function FollowersBanner({ total, gained, base, networks }: { total: number | null; gained: number | null; base: number | null; networks: { label: string; value: number | null }[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl px-3.5 py-3.5 text-white shadow-md sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:px-5 sm:py-4 md:px-6" style={{ background: "linear-gradient(115deg, var(--series-fb), var(--series-ig))" }}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/95 [&_svg]:h-5 [&_svg]:w-5 sm:h-11 sm:w-11" style={{ color: "var(--series-ig)" }} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="9" cy="8.5" r="3.2" />
            <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.6.5 2.7 1.9 3 4.4" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-white/85 sm:text-sm">Seguidores</p>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-bold tabular-nums leading-none md:text-4xl">{fmt(total)}</span>
            {gained != null && (
              <span className="rounded-md bg-white/95 px-2 py-0.5 text-sm font-bold tabular-nums" style={{ color: gained >= 0 ? "#157a15" : "#b42828" }}>
                {gained >= 0 ? "+" : ""}
                {fmt(gained)}
                {base ? ` · ${gained >= 0 ? "+" : ""}${dec((gained / base) * 100, 1)}%` : ""}
              </span>
            )}
          </p>
        </div>
      </div>
      {networks.length > 1 && (
        <div className="grid gap-1.5 sm:ml-auto sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-2" style={{ gridTemplateColumns: `repeat(${Math.min(networks.length, 3)}, minmax(0, 1fr))` }}>
          {networks.map((n) => (
            <div key={n.label} className="min-w-0 rounded-xl bg-white/12 px-1.5 py-1.5 text-center sm:rounded-none sm:bg-transparent sm:p-0 sm:text-right">
              <p className="truncate text-[11px] font-medium text-white/85 sm:text-xs">{n.label}</p>
              <p className="text-lg font-bold tabular-nums leading-tight sm:text-xl">{fmt(n.value)}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** The same gradient banner with any big number: an icon, a label, the value, an optional badge and the figures that go with it. */
export function HeroBanner({ icon, label, value, badge, stats }: { icon: ReactNode; label: string; value: string; badge?: ReactNode; stats?: { label: string; value: string; sub?: string }[] }) {
  return (
    // On a phone the big number sits on top and the figures go in one even row below it; from `sm` they sit beside it.
    <section className="flex flex-col gap-3 rounded-2xl px-3.5 py-3.5 text-white shadow-md sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:px-5 sm:py-4 md:px-6" style={{ background: "linear-gradient(115deg, var(--series-fb), var(--series-ig))" }}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/95 [&_svg]:h-5 [&_svg]:w-5 sm:h-11 sm:w-11" style={{ color: "var(--series-ig)" }} aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-white/85 sm:text-sm">{label}</p>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-bold tabular-nums leading-none md:text-4xl">{value}</span>
            {badge}
          </p>
        </div>
      </div>
      {stats && stats.length > 0 && (
        <div className="grid gap-1.5 sm:ml-auto sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-2" style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 3)}, minmax(0, 1fr))` }}>
          {stats.map((m) => (
            <div key={m.label} className="min-w-0 rounded-xl bg-white/12 px-1.5 py-1.5 text-center sm:rounded-none sm:bg-transparent sm:p-0 sm:text-right">
              <p className="truncate text-[11px] font-medium text-white/85 sm:text-xs">{m.label}</p>
              <p className="text-lg font-bold tabular-nums leading-tight sm:text-xl">{m.value}</p>
              {m.sub && <p className="text-xs text-white/85">{m.sub}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---- Headline numbers -----------------------------------------------------------------------------------------------

export function KpiTile({ label, value, tone, icon, now, before, hint, invert, footer }: { label: string; value: string; tone: Tone; icon: ReactNode; now?: number | null; before?: number | null; hint?: string; invert?: boolean; footer?: ReactNode }) {
  return (
    // On a phone the tile is a compact row (icon beside the figures) so the four of them fit on the first screen; from `sm` it is the tall centred tile.
    <div className="fl-card flex min-w-0 items-center gap-2.5 px-2.5 py-3 text-left sm:flex-col sm:gap-1 sm:px-3 sm:py-4 sm:text-center" title={hint}>
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-white sm:h-11 sm:w-11 [&_svg]:h-4 [&_svg]:w-4 sm:[&_svg]:h-5 sm:[&_svg]:w-5" style={{ background: TONE_BG[tone] }} aria-hidden="true">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start sm:w-full sm:flex-none sm:items-center">
        <p className="max-w-full truncate text-[9px] font-bold uppercase tracking-normal text-ink sm:mt-1 sm:text-[11px] sm:tracking-wide" title={label}>{label}</p>
        <p className="text-xl font-bold leading-tight tabular-nums text-ink sm:text-2xl">{value}</p>
        <p className="min-h-4 text-xs">
          {footer ?? <Change now={now} before={before} invert={invert} />}
        </p>
      </div>
    </div>
  );
}

// ---- Summary list ---------------------------------------------------------------------------------------------------

export function SummaryList({ rows }: { rows: { label: string; value: string; tone: Tone; icon: ReactNode; change?: ReactNode }[] }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-3">
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-white [&_svg]:h-4 [&_svg]:w-4" style={{ background: TONE_BG[r.tone] }} aria-hidden="true">
            {r.icon}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-ink">{r.label}</span>
          <span className="text-sm font-semibold tabular-nums text-ink">{r.value}</span>
          <span className="w-[4.5rem] whitespace-nowrap text-right text-xs">{r.change}</span>
        </li>
      ))}
    </ul>
  );
}

// ---- Donut ----------------------------------------------------------------------------------------------------------

export type DonutSlice = { label: string; value: number; color: string };

export function Donut({ slices, center, sub }: { slices: DonutSlice[]; center: string; sub?: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-32 w-32 flex-none" role="img" aria-label={`${center} ${sub ?? ""}`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="16" />
      {total > 0 &&
        slices.map((s) => {
          const len = (s.value / total) * c;
          const seg = (
            <circle
              key={s.label}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="16"
              strokeDasharray={`${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return seg;
        })}
      <text x="70" y={sub ? 68 : 76} textAnchor="middle" className="fill-ink text-[22px] font-bold" style={{ fill: "var(--ink)" }}>
        {center}
      </text>
      {sub && (
        <text x="70" y="86" textAnchor="middle" style={{ fill: "var(--ink-muted)", fontSize: 10 }}>
          {sub}
        </text>
      )}
    </svg>
  );
}

export function Legend({ rows }: { rows: { label: string; value: string; color: string }[] }) {
  return (
    <ul className="min-w-[9rem] flex-1 space-y-2.5 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: r.color }} />
          <span className="min-w-0 flex-1 truncate text-ink-muted">{r.label}</span>
          <span className="font-semibold tabular-nums text-ink">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function EngagementCard({ rate, posts }: { rate: number | null; posts: SocialPost[] }) {
  const sum = (pick: (p: SocialPost) => number | null | undefined) => posts.reduce((a, p) => a + (pick(p) ?? 0), 0);
  const likes = sum((p) => p.likes);
  const comments = sum((p) => p.comments);
  const saves = sum((p) => p.saves);
  const shares = sum((p) => p.shares);
  const total = sum((p) => p.interactions);
  const slices: DonutSlice[] = [
    { label: "Me gusta", value: likes, color: "var(--series-fb)" },
    { label: "Comentarios", value: comments, color: "var(--series-ig)" },
    { label: "Guardados", value: saves, color: "#d99200" },
    { label: "Compartidos", value: shares, color: "var(--accent)" },
  ];
  const known = slices.reduce((a, s) => a + s.value, 0);
  const shown = known > 0 ? slices : [{ label: "Interacciones", value: total, color: "var(--series-fb)" }];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <Donut slices={shown} center={rate == null ? "—" : `${dec(rate, 1)}%`} sub="interacción" />
      <Legend rows={(known > 0 ? slices : shown).map((s) => ({ label: s.label, value: fmt(s.value), color: s.color }))} />
    </div>
  );
}

// ---- Audience -------------------------------------------------------------------------------------------------------

const GENDER_COLORS = ["var(--series-ig)", "var(--series-fb)", "#d99200"];

export function AudienceCard({ audience }: { audience: InstagramAudience }) {
  const pct = (v: number, list: { value: number }[]) => {
    const total = list.reduce((a, b) => a + b.value, 0);
    return total > 0 ? (v / total) * 100 : 0;
  };
  const gender = audience.gender.map((g, i) => ({ label: g.label, value: g.value, color: GENDER_COLORS[i % GENDER_COLORS.length] }));
  const maxAge = Math.max(...audience.age.map((a) => a.value), 1);
  return (
    <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
      <div className="flex flex-wrap items-center gap-4">
        {gender.length > 0 && (
          <>
            <Donut slices={gender} center={`${Math.round(pct(gender[0].value, gender))}%`} sub={gender[0].label.toLowerCase()} />
            <Legend rows={gender.map((g) => ({ label: g.label, value: `${Math.round(pct(g.value, gender))}%`, color: g.color }))} />
          </>
        )}
      </div>
      <ul className="space-y-2">
        {audience.age.map((a) => (
          <li key={a.label} className="flex items-center gap-3 text-sm">
            <span className="w-12 flex-none text-ink-muted tabular-nums">{a.label}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(3, (a.value / maxAge) * 100)}%`, background: "var(--series-ig)" }} />
            </span>
            <span className="w-10 flex-none text-right font-semibold tabular-nums text-ink">{Math.round(pct(a.value, audience.age))}%</span>
          </li>
        ))}
      </ul>
      {audience.cities.length > 0 && (
        <p className="text-xs text-ink-muted sm:col-span-2">
          Ciudades: {audience.cities.slice(0, 4).map((c, i) => (
            <span key={c.label}>
              {i > 0 && " · "}
              <span className="font-semibold text-ink">{c.label}</span> {Math.round(pct(c.value, audience.cities))}%
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

// ---- Best posts -----------------------------------------------------------------------------------------------------

const MiniHeart = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
    <path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />
  </svg>
);
const MiniComment = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
    <path d="M4 5h16v11H9l-5 4V5Z" />
  </svg>
);
const MiniEye = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export function BestPosts({ posts }: { posts: SocialPost[] }) {
  const top = [...posts].sort((a, b) => b.interactions - a.interactions).slice(0, 5);
  if (top.length === 0) return <p className="text-sm text-ink-muted">Aún no hay publicaciones en este período.</p>;
  return (
    <ul className="space-y-3">
      {top.map((p, i) => {
        const Wrapper = ({ children }: { children: ReactNode }) =>
          p.permalink ? (
            <Link href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl transition hover:bg-surface-2/60">
              {children}
            </Link>
          ) : (
            <div className="flex items-center gap-3">{children}</div>
          );
        return (
          <li key={p.id}>
            <Wrapper>
              <span className="relative flex-none">
                {p.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.thumbnail} alt="" className="h-12 w-12 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface-2 text-[10px] text-ink-faint">{p.type}</span>
                )}
                <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-ink">{i + 1}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{p.text || p.type}</span>
                <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.network === "facebook" ? "var(--series-fb)" : "var(--series-ig)" }} />
                  {p.type} · {shortDate(p.publishedAt)}
                </span>
              </span>
              <span className="flex flex-none flex-col items-end gap-0.5 text-xs tabular-nums text-ink-muted sm:flex-row sm:gap-3">
                <span className="flex items-center gap-1" title="Interacciones">
                  <MiniHeart />
                  <span className="font-semibold text-ink">{fmt(p.likes ?? p.interactions)}</span>
                </span>
                {p.comments != null && (
                  <span className="flex items-center gap-1" title="Comentarios">
                    <MiniComment />
                    {fmt(p.comments)}
                  </span>
                )}
                {p.views != null && (
                  <span className="flex items-center gap-1" title="Visualizaciones">
                    <MiniEye />
                    {fmt(p.views)}
                  </span>
                )}
              </span>
            </Wrapper>
          </li>
        );
      })}
    </ul>
  );
}

// ---- Charts of the content section ----------------------------------------------------------------------------------

/** Vertical columns (soft colour, the best one striped) with the number above each. */
export function ColumnChart({ columns, color = "var(--series-ig)" }: { columns: { key: string; label: string; sub?: string; value: number; text: string; best?: boolean; /** Shown in a bubble when the pointer is over the column. */ hint?: string }[]; color?: string }) {
  const max = Math.max(...columns.map((c) => c.value), 0.0001);
  return (
    <div className="flex items-end gap-3 pt-2" role="img" aria-label="Reacción por tipo de publicación">
      {columns.map((c) => (
        <div key={c.key} className="group/col relative flex min-w-0 flex-1 flex-col items-center gap-1.5" tabIndex={c.hint ? 0 : undefined} aria-label={c.hint ? `${c.label}: ${c.text}, ${c.hint}` : undefined}>
          <span className="text-sm font-bold tabular-nums text-ink">{c.text}</span>
          {c.hint && (
            <span className="pointer-events-none absolute left-1/2 top-7 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-border-strong bg-surface-2 px-2.5 py-1.5 text-xs font-semibold tabular-nums text-ink opacity-0 shadow-lg transition group-hover/col:opacity-100 group-focus/col:opacity-100">
              {c.hint}
            </span>
          )}
          <div className="flex h-44 w-full items-end justify-center">
            <div
              className="w-full max-w-14 rounded-t-xl"
              style={{
                height: `${Math.max(4, (c.value / max) * 100)}%`,
                background: c.best
                  ? `repeating-linear-gradient(135deg, ${color}, ${color} 5px, color-mix(in srgb, ${color} 78%, white) 5px, color-mix(in srgb, ${color} 78%, white) 10px)`
                  : `color-mix(in srgb, ${color} 38%, transparent)`,
              }}
            />
          </div>
          <span className="max-w-full truncate text-xs font-medium text-ink">{c.label}</span>
          {c.sub && <span className="-mt-1 max-w-full truncate text-[11px] text-ink-muted">{c.sub}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * Horizontal bars, one row each: the name and its number on one line, the bar under it, and a small line of context.
 * Reads the same on a phone as on a desktop (the columns it replaces were hard to read at 360 px).
 */
export function BarRows({ rows, color = "var(--series-ig)" }: { rows: { key: string; label: string; sub?: string; value: number; text: string; best?: boolean; thumbnail?: string | null; kind?: string }[]; color?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0.0001);
  const hasThumbs = rows.some((r) => r.thumbnail !== undefined);
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3">
          {hasThumbs &&
            (r.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.thumbnail} alt="" className="h-12 w-12 flex-none rounded-lg object-cover" loading="lazy" />
            ) : (
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-surface-2 text-[10px] text-ink-faint">{r.kind ?? ""}</span>
            ))}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-medium text-ink">
                {r.label}
                {r.best && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-accent">La mejor</span>}
              </span>
              <span className="flex-none text-sm font-bold tabular-nums text-ink">{r.text}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface-2" role="presentation">
              <div
                className="h-full rounded-full"
                style={{
                  width: r.value > 0 ? `${Math.max(3, (r.value / max) * 100)}%` : 0,
                  background: r.best ? color : `color-mix(in srgb, ${color} 55%, transparent)`,
                }}
              />
            </div>
            {r.sub && <p className="mt-1 truncate text-[11px] text-ink-muted">{r.sub}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
