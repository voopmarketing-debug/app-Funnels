"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { MAX_OPTIONS, MAX_VALUES, matchVariants, type ProductOption, type ProductVariant } from "@/lib/store/product";

const IDEAS = ["Talla", "Color", "Tamaño", "Sabor"];

/** "Tallas, colores…": what the buyer picks, and how many there are of each combination. */
export function OptionsField({ options, variants, trackStock, onChange }: { options: ProductOption[]; variants: ProductVariant[]; trackStock: boolean; onChange: (options: ProductOption[], variants: ProductVariant[]) => void }) {
  // What is being typed in each "add a value" box.
  const [typing, setTyping] = useState<Record<number, string>>({});
  const apply = (next: ProductOption[]) => onChange(next, matchVariants(next.filter((o) => o.values.length), variants));
  const edit = (i: number, patch: Partial<ProductOption>) => apply(options.map((o, n) => (n === i ? { ...o, ...patch } : o)));

  function addValues(i: number, raw: string) {
    const fresh = raw.split(/[,;\n]/).map((v) => v.replace(/\s+/g, " ").trim().slice(0, 30)).filter(Boolean);
    if (fresh.length) edit(i, { values: [...new Set([...options[i].values, ...fresh])].slice(0, MAX_VALUES) });
    setTyping((t) => ({ ...t, [i]: "" }));
  }

  const input = "min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-base text-ink outline-none focus:border-accent md:text-sm";
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <div>
        <h3 className="pn-t">Tallas, colores y otras opciones</h3>
        <p className="text-xs text-ink-faint">Lo que tu cliente elige antes de comprar. Déjalo vacío si solo hay una versión.</p>
      </div>
      {options.map((o, i) => (
        <div key={i} className="grid gap-2 rounded-xl bg-surface-2 p-3">
          <div className="flex items-center gap-2">
            <input className={`${input} flex-1`} value={o.name} maxLength={24} placeholder="Ej. Talla" aria-label="Nombre de la opción" list="opciones-ideas" onChange={(e) => edit(i, { name: e.target.value })} />
            <button type="button" className="pn-btn" data-solo="" data-chico="" aria-label={`Quitar ${o.name || "la opción"}`} onClick={() => apply(options.filter((_, n) => n !== i))}>
              <Icon name="trash" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {o.values.map((v) => (
              <button key={v} type="button" className="pn-chip" title={`Quitar ${v}`} aria-label={`Quitar ${v}`} onClick={() => edit(i, { values: o.values.filter((x) => x !== v) })}>
                {v} <span aria-hidden="true">✕</span>
              </button>
            ))}
            <input
              className={`${input} w-44`}
              value={typing[i] ?? ""}
              placeholder={o.values.length ? "Agregar otro" : "Ej. S, M, L"}
              aria-label={`Valores de ${o.name || "la opción"}`}
              onChange={(e) => (/[,;]/.test(e.target.value) ? addValues(i, e.target.value) : setTyping((t) => ({ ...t, [i]: e.target.value })))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                addValues(i, typing[i] ?? "");
              }}
              onBlur={() => addValues(i, typing[i] ?? "")}
            />
          </div>
        </div>
      ))}
      <datalist id="opciones-ideas">
        {IDEAS.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      {options.length < MAX_OPTIONS && (
        <button type="button" className="pn-btn" data-chico="" onClick={() => apply([...options, { name: IDEAS.find((x) => !options.some((o) => o.name === x)) ?? "", values: [] }])}>
          <Icon name="plus" /> Agregar opción
        </button>
      )}
      {trackStock && variants.length > 0 && (
        <div className="grid gap-1.5">
          <p className="text-sm font-medium text-ink-muted">¿Cuántas hay de cada una?</p>
          <ul className="grid max-h-72 gap-1 overflow-y-auto">
            {variants.map((v, i) => (
              <li key={v.values.join("|")}>
                <label className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 text-sm hover:bg-surface-2">
                  {v.values.join(" · ")}
                  <input
                    className={`${input} w-24 text-right tabular-nums`}
                    inputMode="numeric"
                    value={v.stock ? String(v.stock) : ""}
                    placeholder="0"
                    onChange={(e) => onChange(options, variants.map((x, n) => (n === i ? { ...x, stock: Math.min(1_000_000, Number(e.target.value.replace(/\D/g, "").slice(0, 7)) || 0) } : x)))}
                  />
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
