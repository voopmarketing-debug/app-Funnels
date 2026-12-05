"use client";

import { PopoverX } from "@/components/PopoverX";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { stageStyle } from "@/lib/crmStages";
import type { PipelineOption } from "@/lib/crmPipelines";

/**
 * "Mover a embudo y etapa": one menu with every funnel of the business and its stages (like Kommo's), a search box,
 * the current stage marked. It opens over the page (not inside the column that holds the button), so a scrolling
 * board never cuts it off.
 */
export function StagePicker({
  pipelines,
  currentStageId,
  onPick,
  disabled,
  title,
  className,
  children,
}: {
  pipelines: PipelineOption[];
  currentStageId?: string | null;
  onPick: (stageId: string) => void;
  disabled?: boolean;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number; maxH: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function openMenu() {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const width = 300;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const useBelow = below >= 260 || below >= above;
    const maxH = Math.max(220, Math.min(460, useBelow ? below : above));
    setPos({ top: useBelow ? r.bottom + 6 : Math.max(8, r.top - maxH - 6), left, maxH });
    setQuery("");
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (panel.current?.contains(e.target as Node) || trigger.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", () => setOpen(false));
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const q = query.trim().toLowerCase();
  const groups = useMemo(
    () =>
      pipelines
        .map((p) => ({ ...p, stages: !q || p.name.toLowerCase().includes(q) ? p.stages : p.stages.filter((s) => s.name.toLowerCase().includes(q)) }))
        .filter((p) => p.stages.length > 0),
    [pipelines, q],
  );

  return (
    <>
      <button ref={trigger} type="button" title={title} aria-label={title} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => (open ? setOpen(false) : openMenu())} className={className}>
        {children}
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label={title}
            className="fixed z-[70] flex w-[300px] flex-col overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-2xl"
            style={{ top: pos.top, left: pos.left, maxHeight: pos.maxH }}
          >
            <div className="flex items-center gap-1.5 border-b border-border p-2">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar embudo o etapa…"
                aria-label="Buscar embudo o etapa"
                className="h-9 min-w-0 flex-1 rounded-full border border-border bg-background px-3.5 text-sm text-ink outline-none focus:border-border-strong"
              />
              <PopoverX onClose={() => setOpen(false)} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {groups.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-muted">No hay resultados.</p>}
              {groups.map((p) => (
                <div key={p.id} className="mb-1.5">
                  <p className="flex items-center gap-2 px-2.5 pt-2 pb-1 text-[11px] font-bold tracking-wide text-ink-faint uppercase">
                    <span className="truncate">{p.name}</span>
                    {p.isDefault && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold tracking-normal normal-case text-ink-muted">Principal</span>}
                  </p>
                  {p.stages.map((s) => {
                    const current = s.id === currentStageId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (!current) onPick(s.id);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition ${current ? "bg-accent/12 font-semibold text-ink" : "text-ink hover:bg-surface-2"}`}
                      >
                        <span className={`h-2.5 w-2.5 flex-none rounded-full ${stageStyle(s.position).dot}`} />
                        <span className="min-w-0 flex-1 truncate">{s.name}</span>
                        {current && (
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-accent" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
