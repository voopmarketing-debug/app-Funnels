"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The class landing as one pinned scene: the background (glow, floor, sparks and the photo) stays put
 * while every scroll step swaps the block in front of it. Steps are set straight on the DOM, so scrolling
 * never re-renders React. With «reduce motion» the blocks simply stack one after another.
 */
export function ScrollStage({ backdrop, steps, ids, labels }: { backdrop: ReactNode; steps: ReactNode[]; ids: string[]; labels: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const n = steps.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stepEls = Array.from(el.querySelectorAll<HTMLElement>("[data-step-i]"));
    const dots = Array.from(el.querySelectorAll<HTMLElement>("[data-dot-i]"));
    let current = -1;
    let raf = 0;

    const apply = () => {
      raf = 0;
      const vh = window.innerHeight;
      const s = -el.getBoundingClientRect().top / vh;
      const idx = Math.max(0, Math.min(n - 1, Math.floor(s + 0.55)));
      if (idx === current) return;
      current = idx;
      el.dataset.step = String(idx);
      stepEls.forEach((node, i) => {
        node.dataset.state = i === idx ? "active" : i < idx ? "before" : "after";
        node.inert = !reduced && i !== idx;
      });
      dots.forEach((d, i) => d.setAttribute("aria-current", i === idx ? "step" : "false"));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [n]);

  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + i * window.innerHeight, behavior: "smooth" });
  };

  return (
    <div ref={root} className="cz-stage" data-step="0" style={{ "--n": n } as React.CSSProperties}>
      {ids.map((id, i) => (
        <span key={id} id={id} className="cz-anchor" style={{ top: `calc(${i} * 100vh)` }} aria-hidden="true" />
      ))}
      <div className="cz-pin">
        <div className="cz-backdrop" aria-hidden="true">
          {backdrop}
        </div>
        {steps.map((step, i) => (
          <div key={ids[i]} data-step-i={i} data-state={i === 0 ? "active" : "after"} className="cz-step">
            {step}
          </div>
        ))}
        <nav className="cz-dots" aria-label="Avance">
          {labels.map((label, i) => (
            <button key={label} type="button" data-dot-i={i} aria-current={i === 0 ? "step" : "false"} aria-label={label} onClick={() => goTo(i)} />
          ))}
        </nav>
      </div>
    </div>
  );
}
