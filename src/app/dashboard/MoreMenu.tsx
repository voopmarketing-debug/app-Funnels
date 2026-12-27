"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInsideScreen } from "@/components/useInsideScreen";

/** The three-dots button: what a screen uses now and then. Its items may open a <dialog> of their own, so the box stays
    mounted and only closes when nothing inside it is open. */
export function MoreMenu({ label = "Más opciones", small = false, children }: { label?: string; small?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useInsideScreen(box, open);

  useEffect(() => {
    if (!open) return;
    const el = root.current;
    const out = (e: PointerEvent) => !el?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !el?.querySelector("dialog[open]") && setOpen(false);
    // "close" does not bubble: listen while it goes down.
    const done = () => setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    el?.addEventListener("close", done, true);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
      el?.removeEventListener("close", done, true);
    };
  }, [open]);

  return (
    <div ref={root} className="pn-mas">
      <button type="button" className="pn-btn" data-solo="" data-chico={small ? "" : undefined} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      <div ref={box} className="pn-mas-caja" hidden={!open} onClick={(e) => (e.target as Element).closest("[data-cierra]") && setOpen(false)}>
        {children}
      </div>
    </div>
  );
}
