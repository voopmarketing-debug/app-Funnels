"use client";

import { useMemo, useState } from "react";
import type { StagePoint } from "@/lib/analytics";

// Ordinal encoding, not categorical: one hue (the theme accent) getting
// stronger the further along the funnel the stage is — so no legend.
// Plain HTML bars (not SVG) so the labels stay crisp and readable at any
// card width. With several funnels (one per closer) a dropdown picks which
// one to read; "Todos los embudos" shows them one after another.
const ALL = "__all__";

function Bars({ stages }: { stages: StagePoint[] }) {
  const maxCount = Math.max(1, ...stages.map((s) => s.count));
  const total = stages.reduce((sum, s) => sum + s.count, 0);
  const n = Math.max(1, stages.length - 1);
  return (
    <ul className="space-y-3" aria-label="Clientes por etapa del embudo">
      {stages.map((stage, i) => {
        const pct = total > 0 ? Math.round((stage.count / total) * 100) : 0;
        return (
          <li key={stage.pipeline + stage.stage + i} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="min-w-0 truncate text-ink">{stage.stage}</span>
              <span className="flex-none tabular-nums">
                <span className="font-semibold text-ink">{stage.count.toLocaleString("es-CO")}</span>
                <span className="ml-1.5 text-xs text-ink-muted">{pct}%</span>
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${stage.count > 0 ? Math.max(2, (stage.count / maxCount) * 100) : 0}%`,
                  background: `rgba(var(--glow-accent), ${0.45 + (i / n) * 0.55})`,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function StageDistributionChart({ stages }: { stages: StagePoint[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, StagePoint[]>();
    for (const s of stages) map.set(s.pipeline, [...(map.get(s.pipeline) ?? []), s]);
    return [...map.entries()].map(([name, list]) => ({ name, list, total: list.reduce((a, s) => a + s.count, 0) }));
  }, [stages]);
  const [picked, setPicked] = useState<string>(groups[0]?.name ?? ALL);
  const current = groups.find((g) => g.name === picked);

  if (groups.length <= 1) return <Bars stages={stages} />;

  return (
    <div className="space-y-3">
      <select
        aria-label="Embudo"
        value={current ? current.name : ALL}
        onChange={(e) => setPicked(e.target.value)}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-ink"
      >
        {groups.map((g) => (
          <option key={g.name} value={g.name}>
            {g.name} · {g.total.toLocaleString("es-CO")} {g.total === 1 ? "cliente" : "clientes"}
          </option>
        ))}
        <option value={ALL}>Todos los embudos</option>
      </select>
      {current ? (
        <Bars stages={current.list} />
      ) : (
        <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
          {groups.map((g) => (
            <div key={g.name} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{g.name}</p>
              <Bars stages={g.list} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
