"use client";

import { useEffect, useRef } from "react";

/**
 * Drives the green that follows the cursor over the cover: the city picture has a bright lime copy that only
 * shows under the pointer, plus a fine grid. It listens on the parent section and writes --mx / --my / --lv on
 * it (CSS variables, no React state), easing toward the pointer so it trails a little. Does nothing for people
 * who prefer reduced motion; on phones the CSS moves the light by itself.
 */
export function HeroGlow() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let tx = 0.5;
    let ty = 0.4;
    let x = tx;
    let y = ty;
    let target = 0;
    let level = 0;
    let raf = 0;

    const tick = () => {
      x += (tx - x) * 0.14;
      y += (ty - y) * 0.14;
      level += (target - level) * 0.1;
      host.style.setProperty("--mx", `${(x * 100).toFixed(2)}%`);
      host.style.setProperty("--my", `${(y * 100).toFixed(2)}%`);
      host.style.setProperty("--lv", level.toFixed(3));
      const settled = Math.abs(tx - x) < 0.0005 && Math.abs(ty - y) < 0.0005 && Math.abs(target - level) < 0.004;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      ty = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      target = 1;
      wake();
    };
    const leave = () => {
      target = 0;
      wake();
    };

    host.addEventListener("pointermove", move);
    host.addEventListener("pointerenter", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerenter", move);
      host.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <div ref={ref} className="cz-spot" aria-hidden="true" />;
}
