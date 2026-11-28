"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A small "Error" pill; clicking it opens the plain-language reason in a red card (like Kommo), with "Ver más"
 * for the technical detail. It opens over the page so the scrolling chat never cuts it off.
 */
export function ErrorChip({ text, detail, label = "Error", children }: { text: string; detail?: string | null; label?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function toggle() {
    if (open) return setOpen(false);
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const width = 320;
    const left = Math.min(Math.max(8, r.right - width), window.innerWidth - width - 8);
    setPos(r.top > 200 ? { bottom: window.innerHeight - r.top + 6, left } : { top: r.bottom + 6, left });
    setMore(false);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (panel.current?.contains(e.target as Node) || trigger.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const dismiss = () => setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", dismiss);
    document.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full bg-error/15 px-2 py-0.5 text-[12px] font-semibold text-error transition hover:bg-error/25"
      >
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5v5.5M12 16.5v.01" />
        </svg>
        {label}
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            role="alert"
            className="fixed z-[70] w-80 max-w-[calc(100vw-16px)] rounded-lg border border-error/40 bg-surface p-3 text-sm text-ink shadow-2xl"
            style={{ top: pos.top, bottom: pos.bottom, left: pos.left, backgroundImage: "linear-gradient(var(--error-soft, rgba(239,68,68,.12)), var(--error-soft, rgba(239,68,68,.12)))" }}
          >
            <p>
              {text}
              {detail && !more && (
                <>
                  {" "}
                  <button type="button" onClick={() => setMore(true)} className="font-semibold text-accent underline">
                    Ver más
                  </button>
                </>
              )}
            </p>
            {detail && more && <p className="fl-mono mt-2 break-all text-[12px] text-ink-muted">{detail}</p>}
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
