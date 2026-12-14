"use client";

import { useMemo, useState } from "react";
import type { DailyPoint } from "@/lib/analytics";
import { barTopPath, compact, dayLabel, niceBarMax, useChartWidth } from "../redes/LineChart";

const HEIGHT = 220;
const PADDING = { top: 20, right: 10, bottom: 28, left: 36 };
// Theme accent (lime on dark, deep green on light) so the bars read on both.
const BAR_COLOR = "var(--accent)";

/** New customers per day as bars: tap or hover a day to read its number. */
export function ConversationsTrendChart({ data }: { data: DailyPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const { ref, width: WIDTH } = useChartWidth(640);

  const plotW = WIDTH - PADDING.left - PADDING.right;
  const plotH = HEIGHT - PADDING.top - PADDING.bottom;
  const values = data.map((d) => d.value);
  const max = Math.max(0, ...values);
  const isEmpty = max === 0;
  const total = values.reduce((a, b) => a + b, 0);
  const top = useMemo(() => niceBarMax(max), [max]);

  const band = plotW / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(band * 0.7, 28));
  const y = (v: number) => PADDING.top + plotH - (v / top) * plotH;
  const cx = (i: number) => PADDING.left + band * i + band / 2;
  const ticks = [0, top / 2, top];
  // A label for every day while they fit, then every other, every third…
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(plotW / 54)));
  const peak = isEmpty ? -1 : values.indexOf(max);

  return (
    <div className="space-y-3">
      {!isEmpty && (
        <p className="text-xs text-ink-muted">
          <span className="text-sm font-bold tabular-nums text-ink">{total.toLocaleString("es-CO")}</span> en el período
          {peak >= 0 && data.length > 1 && (
            <>
              {" "}
              · el mejor día fue el <span className="font-semibold text-ink">{dayLabel(data[peak].date)}</span> con{" "}
              <span className="font-semibold tabular-nums text-ink">{max}</span>
            </>
          )}
        </p>
      )}
      <div ref={ref} className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setHover(null);
          }}
          role="img"
          aria-label="Clientes nuevos por día"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={y(t)} y2={y(t)} style={{ stroke: "var(--border)" }} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "3 4"} />
              <text x={PADDING.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} style={{ fill: "var(--ink-muted)" }}>
                {compact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const h = d.value > 0 ? Math.max(2, PADDING.top + plotH - y(d.value)) : 0;
            return (
              <g key={d.date}>
                {h > 0 && <path d={barTopPath(cx(i) - barW / 2, PADDING.top + plotH - h, barW, h)} style={{ fill: BAR_COLOR, opacity: hover == null || hover === i ? 1 : 0.4 }} />}
                {i % labelEvery === 0 && (
                  <text x={cx(i)} y={HEIGHT - 8} textAnchor="middle" fontSize={11} style={{ fill: "var(--ink-muted)" }}>
                    {dayLabel(d.date)}
                  </text>
                )}
                {/* The whole column is the target, so a thin bar is still easy to tap. */}
                <rect x={PADDING.left + band * i} y={PADDING.top} width={band} height={plotH} fill="transparent" onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
          {peak >= 0 && hover == null && data.length > 1 && (
            <text x={cx(peak)} y={y(max) - 6} textAnchor="middle" fontSize={11} fontWeight={600} style={{ fill: "var(--ink)" }}>
              {max}
            </text>
          )}
        </svg>
        {isEmpty && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-ink-muted">Sin clientes nuevos en este período</p>}
        {hover != null && !isEmpty && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-border-strong bg-surface-2 px-2.5 py-1.5 text-xs shadow-lg"
            style={{ left: `${Math.min(85, Math.max(15, (cx(hover) / WIDTH) * 100))}%` }}
          >
            <p className="font-semibold tabular-nums text-ink">{data[hover].value} {data[hover].value === 1 ? "cliente nuevo" : "clientes nuevos"}</p>
            <p className="text-ink-muted">{dayLabel(data[hover].date)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
