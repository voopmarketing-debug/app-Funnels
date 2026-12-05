"use client";

import { PopoverX } from "@/components/PopoverX";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type TemplateOption = { id: string; name: string; bodyText: string };

/**
 * The ⚡ button of the message box (like Kommo's): opens the list of approved WhatsApp templates right above the
 * box; picking one puts it in the box, ready to send.
 */
export function TemplateMenu({
  templates,
  onPick,
  disabled,
  highlight,
  className,
  children,
}: {
  templates: TemplateOption[];
  onPick: (template: TemplateOption) => void;
  disabled?: boolean;
  /** Pulses when the 24 h window is closed and a template is the only way to write. */
  highlight?: boolean;
  className: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ bottom: number; left: number; width: number; maxH: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function toggle() {
    if (open) return setOpen(false);
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(320, window.innerWidth - 16);
    setPos({
      bottom: window.innerHeight - r.top + 8,
      left: Math.min(Math.max(8, r.left), window.innerWidth - width - 8),
      width,
      maxH: Math.max(160, Math.min(380, r.top - 16)),
    });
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
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        disabled={disabled}
        title="Plantillas"
        aria-label="Plantillas"
        aria-expanded={open}
        className={`${className} ${highlight ? "animate-pulse !bg-accent/15 !text-accent" : ""}`}
      >
        {children}
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            role="listbox"
            aria-label="Plantillas"
            className="fixed z-[70] flex flex-col overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl"
            style={{ bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
          >
            <div className="flex flex-none items-center justify-between border-b border-border py-1 pl-3 pr-1.5">
              <p className="text-[11px] font-bold tracking-wide text-ink-faint uppercase">Plantillas</p>
              <PopoverX onClose={() => setOpen(false)} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1">
              {templates.length === 0 && (
                <p className="px-3 py-4 text-sm text-ink-muted">Aún no tienes plantillas aprobadas por Meta.</p>
              )}
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  title={t.bodyText}
                  onClick={() => {
                    setOpen(false);
                    onPick(t);
                  }}
                  className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm text-ink transition hover:bg-surface-2"
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
