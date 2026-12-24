"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type Pin = {
  key: string;
  /** Height of the whole pin in units of its width: it decides which column gets it. */
  height: number;
  node: ReactNode;
};

const COLUMN = 236;

/** Pins in columns of their own height, like a cork board: each one goes to the shortest column, so the order still reads
    from left to right. */
export function Muro({ pins, label }: { pins: Pin[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(5);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setCount(Math.min(8, Math.max(2, Math.floor((entry.contentRect.width + 20) / COLUMN)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const columns: Pin[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  for (const pin of pins) {
    const c = heights.indexOf(Math.min(...heights));
    columns[c].push(pin);
    heights[c] += pin.height;
  }

  return (
    <div ref={box} className="sw-muro" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }} aria-label={label} role="group">
      {columns.map((pinsHere, i) => (
        <ul key={i}>
          {pinsHere.map((pin) => (
            <li key={pin.key}>{pin.node}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}
