"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// Daily bar chart shared by Redes sociales and the KPIs: one or more series on
// one shared axis (Facebook in --series-fb, Instagram in --series-ig, validated
// for both themes), side-by-side bars per day, a tap/hover tooltip and, for 2+
// series, a legend. (The file keeps its old name; the helpers below are reused.)

export type ChartSeries = { key: string; label: string; color: string; values: Record<string, number | null> };

const HEIGHT = 230;
const PADDING = { top: 20, right: 10, bottom: 28, left: 44 };

/** Top of the axis: always an even number, so the middle gridline is a whole number too. */
export function niceBarMax(value: number): number {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = magnitude === 1 ? 2 : magnitude / 5;
  return Math.ceil(value / step) * step;
}

/** A bar with its top corners rounded, sitting on the baseline. */
export function barTopPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export const dayLabel = (day: string) => new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(".", ",")} M`;
  if (abs >= 10_000) return `${Math.round(n / 1000)} mil`;
  return Math.round(n).toLocaleString("es-CO");
}

export function useChartWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, Math.round(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

export function DailyBarChart({
  days,
  series,
  format = (n) => n.toLocaleString("es-CO"),
  emptyText = "Sin datos en este período",
  label,
}: {
  days: string[];
  series: ChartSeries[];
  format?: (n: number) => string;
  emptyText?: string;
  label: string;
}) {
  const { ref, width: WIDTH } = useChartWidth(640);
  const [hover, setHover] = useState<number | null>(null);
  const plotW = WIDTH - PADDING.left - PADDING.right;
  const plotH = HEIGHT - PADDING.top - PADDING.bottom;
  const n = series.length;

  const all = series.flatMap((s) => days.map((d) => s.values[d]).filter((v): v is number => v != null && v > 0));
  const isEmpty = all.length === 0;
  const top = useMemo(() => niceBarMax(Math.max(0, ...all)), [all]);

  const band = plotW / Math.max(1, days.length);
  const groupW = Math.max(3, Math.min(band * (n > 1 ? 0.88 : 0.74), 22 * n + 4 * (n - 1)));
  const gap = n > 1 ? Math.min(2, groupW * 0.08) : 0;
  const barW = Math.max(2, (groupW - gap * (n - 1)) / n);
  const y = (v: number) => PADDING.top + plotH - (v / top) * plotH;
  const cx = (i: number) => PADDING.left + band * i + band / 2;

  const ticks = [0, top / 2, top];
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(plotW / 54)));

  // The tallest day gets its number on top while nothing is selected, so there is always one value to read.
  const dayTotals = days.map((d) => Math.max(0, ...series.map((s) => s.values[d] ?? 0)));
  const peak = n === 1 ? dayTotals.indexOf(Math.max(...dayTotals)) : -1;
  const hoverDay = hover != null ? days[hover] : null;

  return (
    <div className="space-y-3">
      {n > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setHover(null);
          }}
          role="img"
          aria-label={label}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={y(t)} y2={y(t)} style={{ stroke: "var(--border)" }} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "3 4"} />
              <text x={PADDING.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} style={{ fill: "var(--ink-muted)" }}>
                {compact(t)}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x0 = cx(i) - groupW / 2;
            return (
              <g key={d}>
                {!isEmpty &&
                  series.map((s, k) => {
                    const v = s.values[d];
                    if (v == null || v <= 0) return null;
                    const h = Math.max(2, PADDING.top + plotH - y(v));
                    return (
                      <path
                        key={s.key}
                        d={barTopPath(x0 + k * (barW + gap), PADDING.top + plotH - h, barW, h)}
                        style={{ fill: s.color, opacity: hover == null || hover === i ? 1 : 0.4 }}
                      />
                    );
                  })}
                {i % labelEvery === 0 && (
                  <text x={cx(i)} y={HEIGHT - 8} textAnchor="middle" fontSize={11} style={{ fill: "var(--ink-muted)" }}>
                    {dayLabel(d)}
                  </text>
                )}
                {/* The whole column is the target, so a thin bar is still easy to tap. */}
                <rect x={PADDING.left + band * i} y={PADDING.top} width={band} height={plotH} fill="transparent" onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
          {!isEmpty && peak >= 0 && hover == null && dayTotals[peak] > 0 && days.length > 1 && (
            <text x={cx(peak)} y={y(dayTotals[peak]) - 6} textAnchor="middle" fontSize={11} fontWeight={600} style={{ fill: "var(--ink)" }}>
              {compact(dayTotals[peak])}
            </text>
          )}
        </svg>
        {isEmpty && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-ink-muted">{emptyText}</p>}
        {hoverDay && !isEmpty && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-36 -translate-x-1/2 rounded-md border border-border-strong bg-surface-2 px-2.5 py-1.5 text-xs shadow-lg"
            style={{ left: `${Math.min(85, Math.max(15, (cx(hover!) / WIDTH) * 100))}%` }}
          >
            <p className="mb-1 text-ink-muted">{dayLabel(hoverDay)}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="font-semibold tabular-nums text-ink">{s.values[hoverDay] == null ? "—" : format(s.values[hoverDay]!)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
