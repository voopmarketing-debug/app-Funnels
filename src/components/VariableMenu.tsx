"use client";

import { PopoverX } from "@/components/PopoverX";
import { useEffect, useRef, useState } from "react";
import { useInsideScreen } from "./useInsideScreen";

// The "[···]" button under a text box: a short list of data (name, last name…)
// that is put where the cursor is and filled in for each person when sent.

export type VariableItem = { key: string; label: string; help?: string };

export function VariableMenu({ items, onPick, className = "" }: { items: VariableItem[]; onPick: (key: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useInsideScreen(list, open);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") setOpen(false);
      } else if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Poner el nombre u otro dato de la persona"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold text-ink-muted transition hover:border-accent hover:text-ink aria-expanded:border-accent aria-expanded:text-ink"
      >
        <span className="fl-mono" aria-hidden="true">
          [···]
        </span>
        Datos
      </button>
      {open && (
        <ul ref={list} role="menu" className="absolute bottom-full left-0 z-30 mb-1 max-h-64 w-60 overflow-y-auto rounded-xl border border-border-strong bg-surface-2 p-1 shadow-xl">
          <li role="none" className="flex justify-end">
            <PopoverX onClose={() => setOpen(false)} />
          </li>
          {items.map((it) => (
            <li key={it.key} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPick(it.key);
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface"
              >
                {it.label}
                {it.help && <span className="block text-[11px] text-ink-muted">{it.help}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
